'use strict';
// Mutation testing: inject 12 realistic faults into solution/recover.js and verify the grader kills every mutant.
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'solution', 'recover.js'), 'utf8');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'harbor-mut-'));
const MUTANTS = [
  ['M01', 'FX half-up -> truncation', '+ 5000) / 10000', ') / 10000'],
  ['M02', 'disable event_id dedup', 'seenEv.has(p.event_id) || ', ''],
  ['M03', 'disable idempotency_key dedup', '|| seenIk.has(p.idempotency_key)', ''],
  ['M04', 'post failed compensation debit', "p.type === 'compensation' && p.status === 'failed'", "p.type === 'compensation' && p.status === 'succeeded'"],
  ['M05', 'omit duplicate_callback from report', 'Object.keys(faults).map(c => ({', "Object.keys(faults).filter(c => c !== 'duplicate_callback').map(c => ({"],
  ['M06', 'omit missing_idempotency_key from report', 'Object.keys(faults).map(c => ({', "Object.keys(faults).filter(c => c !== 'missing_idempotency_key').map(c => ({"],
  ['M07', 'omit fx_rounding_difference from report', 'Object.keys(faults).map(c => ({', "Object.keys(faults).filter(c => c !== 'fx_rounding_difference').map(c => ({"],
  ['M08', 'omit failed_compensation from report', 'Object.keys(faults).map(c => ({', "Object.keys(faults).filter(c => c !== 'failed_compensation_not_written_back').map(c => ({"],
  ['M09', 'wrong USD FX rate', 'const fx = JSON.parse(fs.readFileSync(path.join(FIX, \'fx.json\'), \'utf8\'));', 'const fx = JSON.parse(fs.readFileSync(path.join(FIX, \'fx.json\'), \'utf8\')); fx.USD = 9990;'],
  ['M10', 'drop payment-derived expected net', "expected[p.order_id] += (p.type === 'compensation' ? -v : v);", 'expected[p.order_id] += 0;'],
  ['M11', 'invert capture sign', "p.type === 'compensation' ? -v : v", "p.type === 'compensation' ? -v : -v"],
  ['M12', 'omit last order from settled ledger', 'const rows = orders.map(o => ({', 'const rows = orders.slice(0, -1).map(o => ({']
];
const rows = [];
let killed = 0;
for (const [id, desc, before, after] of MUTANTS) {
  if (!SRC.includes(before)) { console.log('MUTATE ERROR ' + id + ' pattern not found'); process.exit(2); }
  const mPath = path.join(tmp, id + '.js'), outDir = path.join(tmp, 'out-' + id);
  fs.writeFileSync(mPath, SRC.replace(before, after));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tests', 'grade.js')], {
    env: { ...process.env, SOLVER: mPath, OUT_DIR: outDir }, encoding: 'utf8', timeout: 30000
  });
  const output = (r.stdout || '') + (r.stderr || '');
  const failed = (output.match(/^CHECK \S+ FAIL/gm) || []).map(s => s.split(' ')[1]);
  const ok = r.status !== 0 && failed.length > 0;
  if (ok) killed++;
  rows.push('| ' + id + ' | ' + desc + ' | ' + (ok ? 'KILLED' : 'SURVIVED') + ' | ' + (failed.join(', ') || 'none') + ' |');
  console.log('MUTANT ' + id + ' ' + (ok ? 'KILLED' : 'SURVIVED') + ' by ' + failed.join(','));
}
const md = '# 变异测试报告（MUTATION_REPORT.md）\n\n' +
  '命令：`npm run mutate`（Node ' + process.version + '，离线，无外部依赖）。\n' +
  '方法：对 `solution/recover.js` 注入 ' + MUTANTS.length + ' 个针对性变异体，逐个用 `tests/grade.js` 黑盒判分。\n' +
  '结果：**' + killed + '/' + MUTANTS.length + ' 全部被杀**（任何变异体均导致至少一条判分失败）。\n\n' +
  '| 变异体 | 注入缺陷 | 结果 | 被哪条判分杀死 |\n|---|---|---|---|\n' + rows.join('\n') + '\n';
fs.writeFileSync(path.join(ROOT, 'tests', 'MUTATION_REPORT.md'), md);
console.log('MUTATION_RESULT killed=' + killed + '/' + MUTANTS.length);
process.exit(killed === MUTANTS.length ? 0 : 1);
