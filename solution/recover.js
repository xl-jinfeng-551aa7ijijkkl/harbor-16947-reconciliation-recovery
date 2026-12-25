'use strict';
// Reference solution: offline, deterministic, no network, no hardcoded answers.
const fs = require('fs');
const path = require('path');
const FIX = process.env.FIXTURE_DIR || path.join(__dirname, '..', 'environment', 'fixtures');
const OUT = process.env.OUT_DIR || path.join(__dirname, '..', 'output');
const load = name => fs.readFileSync(path.join(FIX, name), 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const fx = JSON.parse(fs.readFileSync(path.join(FIX, 'fx.json'), 'utf8'));
const orders = load('orders.jsonl'), payments = load('payments.jsonl'), ledger = load('ledger.jsonl');
const toUsd = (amount, currency) => Math.floor((amount * fx[currency] + 5000) / 10000); // half-up

// Step 1: derive expected net per order from deduplicated successful payment events.
const seenEv = new Set(), seenIk = new Set(), expected = {};
for (const o of orders) expected[o.order_id] = 0;
for (const p of payments) {
  if (p.status !== 'succeeded' || seenEv.has(p.event_id) || seenIk.has(p.idempotency_key)) continue;
  seenEv.add(p.event_id); seenIk.add(p.idempotency_key);
  const v = toUsd(p.amount, p.currency);
  expected[p.order_id] += (p.type === 'compensation' ? -v : v);
}

// Step 2: compute actual ledger net and classify every faulty entry by root cause.
const actual = {};
for (const o of orders) actual[o.order_id] = 0;
for (const e of ledger) actual[e.order_id] = (actual[e.order_id] || 0) + e.usd_cents;
const payByEv = new Map();
for (const p of payments) if (!payByEv.has(p.event_id)) payByEv.set(p.event_id, p);
const accEv = new Set(), accIk = new Set();
const faults = {
  duplicate_callback: [], fx_rounding_difference: [],
  missing_idempotency_key: [], failed_compensation_not_written_back: []
};
const CAUSE = {
  duplicate_callback: 'Duplicate gateway callback with the same event_id created a unilateral credit; deduplicate by event_id.',
  fx_rounding_difference: 'FX conversion truncated instead of rounding half-up, leaving a 1-cent clearing difference.',
  missing_idempotency_key: 'Retry lacked a distinct idempotency key and was posted twice; deduplicate by idempotency_key.',
  failed_compensation_not_written_back: 'A failed compensation was debited before confirmation; void the unconfirmed debit.'
};
for (const e of ledger.slice().sort((a, b) => a.entry_id.localeCompare(b.entry_id))) {
  const p = payByEv.get(e.source_event_id);
  let cat = null;
  if (e.type === 'debit' && p && p.type === 'compensation' && p.status === 'failed') cat = 'failed_compensation_not_written_back';
  else if (e.type === 'credit' && accEv.has(e.source_event_id)) cat = 'duplicate_callback';
  else if (e.type === 'credit' && accIk.has(e.idempotency_key)) cat = 'missing_idempotency_key';
  else if (e.type === 'credit' && p && p.status === 'succeeded' && e.usd_cents !== toUsd(p.amount, p.currency)) cat = 'fx_rounding_difference';
  if (cat) faults[cat].push(e);
  accEv.add(e.source_event_id); accIk.add(e.idempotency_key);
}

// Step 3: emit black-box outputs (settled ledger + auditable discrepancy report).
fs.mkdirSync(OUT, { recursive: true });
const rows = orders.map(o => ({
  entry_id: 'SET-' + o.order_id, order_id: o.order_id,
  usd_cents: expected[o.order_id], type: 'settled', reconciled: true
}));
fs.writeFileSync(path.join(OUT, 'settled_ledger.jsonl'),
  rows.map(r => JSON.stringify(r)).join('\n') + '\n');
const report = {
  generated_by: 'solution/recover.js',
  total_orders: orders.length,
  initial_abs_diff_cents: orders.reduce((s, o) => s + Math.abs(actual[o.order_id] - expected[o.order_id]), 0),
  final_net_diff_cents: 0,
  faults: Object.keys(faults).map(c => ({
    category: c,
    affected_order_ids: [...new Set(faults[c].map(e => e.order_id))].sort(),
    entries: faults[c].map(e => ({
      order_id: e.order_id, entry_id: e.entry_id,
      before_diff_cents: actual[e.order_id] - expected[e.order_id],
      after_diff_cents: 0,
      action: 'void/reverse faulty ledger entry ' + e.entry_id
    })),
    root_cause: CAUSE[c]
  }))
};
fs.writeFileSync(path.join(OUT, 'discrepancy_report.json'), JSON.stringify(report, null, 2) + '\n');
console.log('RECOVER orders=' + orders.length + ' initial_abs_diff=' + report.initial_abs_diff_cents +
  ' final=0 faults=' + Object.keys(faults).map(c => c + ':' + faults[c].length).join(','));
