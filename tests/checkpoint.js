'use strict';
// Milestone checkpoint runner: npm run checkpoint -- M1 (or no arg -> all).
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync, spawnSync } = require('child_process');
const crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const target = process.argv[2] || 'ALL';
const lines = p => fs.readFileSync(p, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const F = path.join(ROOT, 'environment', 'fixtures');
let okAll = true;
function step(id, name, fn) {
  if (target !== 'ALL' && target !== id) return;
  try {
    const detail = fn();
    console.log('CHECKPOINT ' + id + ' PASS - ' + name + ': ' + detail);
  } catch (e) {
    okAll = false;
    console.log('CHECKPOINT ' + id + ' FAIL - ' + name + ': ' + e.message);
  }
}
function grade(solver, fix, out) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tests', 'grade.js')], {
    env: { ...process.env, SOLVER: solver, FIXTURE_DIR: fix, OUT_DIR: out }, encoding: 'utf8', timeout: 30000
  });
  return { status: r.status, text: (r.stdout || '') + (r.stderr || '') };
}
step('M1', 'fixtures valid & 4 fault categories represented', () => {
  const o = lines(path.join(F, 'orders.jsonl')), p = lines(path.join(F, 'payments.jsonl')), l = lines(path.join(F, 'ledger.jsonl'));
  const tags = new Set(l.map(e => e.tag).filter(t => t !== 'clean'));
  if (o.length !== 10 || tags.size !== 4) throw new Error('orders=' + o.length + ' fault_tags=' + tags.size);
  return o.length + ' orders, ' + p.length + ' events, ' + l.length + ' ledger rows, tags=' + [...tags].join('/');
});
step('M2', 'empty submission fails grader', () => {
  const r = grade(path.join(ROOT, 'environment', 'recover.js'), F, path.join(os.tmpdir(), 'harbor-cp-m2'));
  if (r.status === 0) throw new Error('starter unexpectedly passed');
  return 'starter exit=' + r.status + ' (' + (r.text.match(/CHECK \S+ FAIL/g) || []).length + ' failed checks)';
});
step('M3', 'reference solution passes main checks', () => {
  const r = grade(path.join(ROOT, 'solution', 'recover.js'), F, path.join(os.tmpdir(), 'harbor-cp-m3'));
  if (r.status !== 0) throw new Error('reference solution failed: ' + r.text);
  return 'MAIN.C1/C2/C3 + HELDOUT.C1/C2 all PASS';
});
step('M4', 'mutation matrix >=8 mutants all killed', () => {
  const md = fs.readFileSync(path.join(ROOT, 'tests', 'MUTATION_REPORT.md'), 'utf8');
  const killed = (md.match(/\| KILLED \|/g) || []).length, survived = (md.match(/\| SURVIVED \|/g) || []).length;
  if (killed < 8 || survived > 0) throw new Error('killed=' + killed + ' survived=' + survived);
  return killed + '/' + (killed + survived) + ' mutants killed';
});
step('M5', 'determinism & held-out perturbation', () => {
  const r = grade(path.join(ROOT, 'solution', 'recover.js'), F, path.join(os.tmpdir(), 'harbor-cp-m5'));
  if (!r.text.includes('MAIN.C3 PASS') || !r.text.includes('HELDOUT.C1 PASS') || !r.text.includes('HELDOUT.C2 PASS'))
    throw new Error('determinism/held-out check missing');
  return 'MAIN.C3 PASS, HELDOUT.C1 PASS, HELDOUT.C2 PASS';
});
step('M6', 'uniqueness SHA-256 & license', () => {
  const sha = fs.readFileSync(path.join(ROOT, 'uniqueness.sha256'), 'utf8').trim().split('\n');
  for (const line of sha) {
    const [hash, file] = line.trim().split(/\s+/);
    const buf = fs.readFileSync(path.join(ROOT, file));
    if (crypto.createHash('sha256').update(buf).digest('hex') !== hash) throw new Error('hash mismatch: ' + file);
  }
  const src = fs.readFileSync(path.join(ROOT, 'SOURCES.md'), 'utf8');
  if (!src.includes('AI 模型训练') || !src.includes('改写')) throw new Error('license scope missing');
  return sha.length + ' SHA-256 entries verified; SOURCES.md license scope OK';
});
console.log('CHECKPOINT_RESULT ' + (okAll ? 'ALL_PASS' : 'HAS_FAILURE'));
process.exit(okAll ? 0 : 1);
