# 变异测试报告（MUTATION_REPORT.md）

命令：`npm run mutate`（Node v22.23.4，离线，无外部依赖）。
方法：对 `solution/recover.js` 注入 12 个针对性变异体，逐个用 `tests/grade.js` 黑盒判分。
结果：**12/12 全部被杀**（任何变异体均导致至少一条判分失败）。

| 变异体 | 注入缺陷 | 结果 | 被哪条判分杀死 |
|---|---|---|---|
| M01 | FX half-up -> truncation | KILLED | MAIN.C1, MAIN.C2, HELDOUT.C1, HELDOUT.C2 |
| M02 | disable event_id dedup | KILLED | MAIN.C1, MAIN.C2, HELDOUT.C1, HELDOUT.C2 |
| M03 | disable idempotency_key dedup | KILLED | MAIN.C1, MAIN.C2, HELDOUT.C1, HELDOUT.C2 |
| M04 | post failed compensation debit | KILLED | MAIN.C2, HELDOUT.C2 |
| M05 | omit duplicate_callback from report | KILLED | MAIN.C2, HELDOUT.C2 |
| M06 | omit missing_idempotency_key from report | KILLED | MAIN.C2, HELDOUT.C2 |
| M07 | omit fx_rounding_difference from report | KILLED | MAIN.C2, HELDOUT.C2 |
| M08 | omit failed_compensation from report | KILLED | MAIN.C2, HELDOUT.C2 |
| M09 | wrong USD FX rate | KILLED | MAIN.C1, MAIN.C2, HELDOUT.C1, HELDOUT.C2 |
| M10 | drop payment-derived expected net | KILLED | MAIN.C1, MAIN.C2, HELDOUT.C1, HELDOUT.C2 |
| M11 | invert capture sign | KILLED | MAIN.C1, MAIN.C2, HELDOUT.C1, HELDOUT.C2 |
| M12 | omit last order from settled ledger | KILLED | MAIN.C1, HELDOUT.C1 |
