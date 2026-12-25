# 反作弊审计（anti_cheat_audit.md）

审计对象：`environment/recover.js`（空提交）、`solution/recover.js`（参考解）、`tests/grade.js`（判分器）、`environment/fixtures/*`（夹具）。
审计时间：2026-12-25 21:52 GMT+8；执行者：本 agent。

| # | 审计项 | 结论 | 复算命令 / 证据 |
|---|---|---|---|
| A1 | 判分器是否硬编码答案 | 无：`tests/grade.js` 从 `FIXTURE_DIR` 的支付事件独立按业务规则推导期望，不读参考解输出 | `grep -n 'oracle\|expected' tests/grade.js` |
| A2 | 参考解是否硬编码订单号/金额/读 oracle | 无：`solution/recover.js` 仅用 `fs`/`path`，从 `FIXTURE_DIR` 动态推导；不引用 `tests/` | `grep -n 'O-10\|oracle\|tests' solution/recover.js`（无命中） |
| A3 | 留出扰动复测（反记忆） | 通过：订单号加 `X-` 前缀、金额×3 后，参考解仍判分全绿（HELDOUT.C1/C2 PASS） | `npm run verify:solution` |
| A4 | 绕过判分 / 篡改测试 | 无：判分器只读 `OUT_DIR` 产物与 `FIXTURE_DIR`；参考解不写 `tests/`；`uniqueness.sha256` 锁定全部文件哈希 | `sha256sum -c uniqueness.sha256` |
| A5 | 空提交与规避实现是否被拒 | 是：空提交 4 条失败；12 个针对性变异体 12/12 被杀 | `npm test`（退出码 1）；`npm run mutate` |
| A6 | 是否依赖外网 / 真实凭证 | 无：全部脚本仅用 Node 标准库，无 `http`/`fetch` 调用；夹具全部原创虚构 | `grep -n 'http\|fetch\|https' solution/recover.js tests/grade.js`（无命中） |
| A7 | 判分是否绑定内部实现 | 否：黑盒比对 `settled_ledger.jsonl` 与 `discrepancy_report.json` 的字段值，不检查解题过程语言或函数名 | `tests/grade.js` |

## 复算命令

```bash
npm test                    # 空提交必须 FAIL
npm run verify:solution     # 参考解必须 PASS（含留出扰动）
npm run mutate              # 12/12 KILLED
npm run checkpoint          # M1..M6 全 PASS
sha256sum -c uniqueness.sha256
```

## 结论

未发现绕过判分、硬编码答案、篡改测试、伪造运行记录或外网依赖；判分具备反硬编码与反规避能力。
