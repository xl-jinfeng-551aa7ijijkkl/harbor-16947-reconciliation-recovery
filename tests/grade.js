'use strict';
// Black-box grader: never imports the solver and never inspects its internals.
// Usage: node tests/grade.js [--solution]  |  SOLVER=... FIXTURE_DIR=... OUT_DIR=... node tests/grade.js
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const useSolution = process.argv.includes('--solution');
const SOLVER = process.env.SOLVER || path.join(ROOT, useSolution ? 'solution' : 'environment', 'recover.js');
const FIX = process.env.FIXTURE_DIR || path.join(ROOT, 'environment', 'fixtures');
const OUT = process.env.OUT_DIR || path.join(ROOT, 'output');
let pass = 0, fail = 0, failedChecks = [];
function check(id, ok, detail) {
  console.log((ok ? 'CHECK ' : 'CHECK ') + id + ' ' + (ok ? 'PASS' : 'FAIL') + ' - ' + detail);
  if (ok) pass++; else { fail++; failedChecks.push(id); }
}
const lines = p => fs.readFileSync(p, 'utf8').trim().split('\n').filter(Boolean).map(s => JSON.parse(s));
const fx = JSON.parse(fs.readFileSync(path.join(FIX, 'fx.json'), 'utf8'));
const orders = lines(path.join(FIX, 'orders.jsonl'));
const payments = lines(path.join(FIX, 'payments.jsonl'));
const ledger = lines(path.join(FIX, 'ledger.jsonl'));
const halfUp = (amt, cur) => Math.floor((amt * fx[cur] + 5000) / 10000);
// Independent oracle derived from the payment-event rules.
function oracle(ord = orders, pay = payments) {
  const exp = {}, ev = new Set(), ik = new Set();
  for (const o of ord) exp[o.order_id] = 0;
  const sorted = pay.slice().sort((a, b) => a.event_id.localeCompare(b.event_id) || a.payment_id.localeCompare(b.payment_id));
  for (const p of sorted) {
    if (p.status !== 'succeeded' || ev.has(p.event_id) || ik.has(p.idempotency_key)) continue;
    ev.add(p.event_id); ik.add(p.idempotency_key);
    const v = halfUp(p.amount, p.currency);
    exp[p.order_id] += p.type === 'compensation' ? -v : v;
  }
  return exp;
}
function actualNet(ord = orders, led = ledger) {
  const act = {};
  for (const o of ord) act[o.order_id] = 0;
  for (const e of led) act[e.order_id] = (act[e.order_id] || 0) + e.usd_cents;
  return act;
}
function expectedFaults(ord = orders, pay = payments, led = ledger) {
  const pByEv = new Map();
  for (const p of pay) if (!pByEv.has(p.event_id)) pByEv.set(p.event_id, p);
  const seenEv = new Set(), seenIk = new Set(), out = {};
  const cats = ['duplicate_callback', 'fx_rounding_difference', 'missing_idempotency_key', 'failed_compensation_not_written_back'];
  for (const c of cats) out[c] = new Set();
  for (const e of led.slice().sort((a, b) => a.entry_id.localeCompare(b.entry_id))) {
    const p = pByEv.get(e.source_event_id);
    if (e.type === 'debit' && p && p.type === 'compensation' && p.status === 'failed') out.failed_compensation_not_written_back.add(e.order_id);
    else if (e.type === 'credit' && seenEv.has(e.source_event_id)) out.duplicate_callback.add(e.order_id);
    else if (e.type === 'credit' && seenIk.has(e.idempotency_key)) out.missing_idempotency_key.add(e.order_id);
    else if (e.type === 'credit' && p && p.status === 'succeeded' && e.usd_cents !== halfUp(p.amount, p.currency)) out.fx_rounding_difference.add(e.order_id);
    seenEv.add(e.source_event_id); seenIk.add(e.idempotency_key);
  }
  return out;
}
function runSolver(solver, fix, out) {
  execFileSync(process.execPath, [solver], {
    env: { ...process.env, FIXTURE_DIR: fix, OUT_DIR: out },
    stdio: 'pipe', timeout: 30000
  });
}
function gradeOutputs(exp, act, out, tag, ord = orders, want = expectedFaults()) {
  const settledPath = path.join(out, 'settled_ledger.jsonl');
  const reportPath = path.join(out, 'discrepancy_report.json');
  let settled = null, report = null;
  try { settled = lines(settledPath); } catch (e) { check(tag + '.C1', false, 'settled_ledger.jsonl unreadable'); }
  try { report = JSON.parse(fs.readFileSync(reportPath, 'utf8')); } catch (e) { check(tag + '.C2', false, 'discrepancy_report.json unreadable'); }
  if (settled) {
    const byOrder = new Map(settled.map(r => [r.order_id, r]));
    const ok = settled.length === ord.length && ord.every(o => byOrder.has(o.order_id) && byOrder.get(o.order_id).usd_cents === exp[o.order_id]);
    check(tag + '.C1', ok, 'settled ledger net equals independently derived expectation for all ' + ord.length + ' orders; got ' + settled.length + ' rows');
  }
  if (report) {
    const initAbs = ord.reduce((s, o) => s + Math.abs(act[o.order_id] - exp[o.order_id]), 0);
    const got = {};
    for (const f of (report.faults || [])) got[f.category] = (f.affected_order_ids || []).slice().sort();
    const catsOk = Object.keys(want).every(c => JSON.stringify(got[c] || []) === JSON.stringify([...want[c]].sort()));
    const ok = report.initial_abs_diff_cents === initAbs && report.final_net_diff_cents === 0 && catsOk;
    check(tag + '.C2', ok, 'report initial_abs_diff=' + report.initial_abs_diff_cents + ' (want ' + initAbs +
      '), final=0, 4 fault categories + affected order IDs ' + (catsOk ? 'match' : 'MISMATCH'));
  }
}
try {
  const exp = oracle(), act = actualNet();
  console.log('GRADER solver=' + path.basename(SOLVER) + ' fixtures=' + path.basename(FIX) + ' node=' + process.version);
  runSolver(SOLVER, FIX, OUT);
  gradeOutputs(exp, act, OUT, 'MAIN');

  // C3: determinism (two consecutive runs produce byte-identical outputs)
  const snap = fs.readFileSync(path.join(OUT, 'settled_ledger.jsonl'), 'utf8') + fs.readFileSync(path.join(OUT, 'discrepancy_report.json'), 'utf8');
  const out2 = fs.mkdtempSync(path.join(os.tmpdir(), 'harbor-det-'));
  runSolver(SOLVER, FIX, out2);
  const snap2 = fs.readFileSync(path.join(out2, 'settled_ledger.jsonl'), 'utf8') + fs.readFileSync(path.join(out2, 'discrepancy_report.json'), 'utf8');
  check('MAIN.C3', snap === snap2, 'two consecutive runs produce byte-identical settled ledger + report');

  // C4: held-out perturbation (renamed IDs, 3x amounts, no hardcoded answers possible)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'harbor-held-'));
  const fixH = path.join(tmp, 'fixtures'), outH = path.join(tmp, 'output');
  fs.mkdirSync(fixH);
  const remap = s => s.replace(/^(O-|E-|P-|L-|IK-|C-|CP-)/, 'X-$1');
  const mapRow = r => Object.fromEntries(Object.entries(r).map(([k, v]) => {
    if (k === 'amount' || k === 'usd_cents') return [k, v * 3];
    if (typeof v !== 'string') return [k, v];
    if (k === 'currency' || k === 'status' || k === 'type' || k === 'tag' || k === 'occurred_at') return [k, v];
    return [k, remap(v)];
  }));
  for (const n of ['orders.jsonl', 'payments.jsonl', 'ledger.jsonl']) {
    fs.writeFileSync(path.join(fixH, n), lines(path.join(FIX, n)).map(r => JSON.stringify(mapRow(r))).join('\n') + '\n');
  }
  fs.copyFileSync(path.join(FIX, 'fx.json'), path.join(fixH, 'fx.json'));
  const hOrders = lines(path.join(fixH, 'orders.jsonl')), hPayments = lines(path.join(fixH, 'payments.jsonl')), hLedger = lines(path.join(fixH, 'ledger.jsonl'));
  const hExp = oracle(hOrders, hPayments), hAct = actualNet(hOrders, hLedger);
  const hFaults = expectedFaults(hOrders, hPayments, hLedger);
  runSolver(SOLVER, fixH, outH);
  gradeOutputs(hExp, hAct, outH, 'HELDOUT', hOrders, hFaults);
} catch (e) {
  check('RUN.EXCEPTION', false, String(e && e.message || e));
}
console.log('RESULT pass=' + pass + ' fail=' + fail + (failedChecks.length ? ' failed=' + failedChecks.join(',') : ''));
process.exit(fail ? 1 : 0);
