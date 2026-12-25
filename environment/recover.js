'use strict';
// Starter skeleton (intentionally incomplete): copies the broken ledger and writes an empty report.
// Replace this file (or pass SOLVER=solution/recover.js) to diagnose and repair the 4 faults.
const fs = require('fs');
const path = require('path');
const FIX = process.env.FIXTURE_DIR || path.join(__dirname, 'fixtures');
const OUT = process.env.OUT_DIR || path.join(__dirname, '..', 'output');
fs.mkdirSync(OUT, { recursive: true });
const ledger = fs.readFileSync(path.join(FIX, 'ledger.jsonl'), 'utf8');
fs.writeFileSync(path.join(OUT, 'settled_ledger.jsonl'), ledger);
fs.writeFileSync(path.join(OUT, 'discrepancy_report.json'), JSON.stringify({
  generated_by: 'environment/recover.js', total_orders: 0,
  initial_abs_diff_cents: 0, final_net_diff_cents: 0, faults: []
}, null, 2) + '\n');
console.log('STARTER: ledger copied unchanged (no fault diagnosis or recovery performed)');
