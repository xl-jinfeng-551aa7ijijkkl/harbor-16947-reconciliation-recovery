# 任务说明：对账差异与单边账恢复（支付清结算·故障诊断与恢复·困难）

## 1. 原始需求（委托方口吻，含多轮演进）

> 我们是虚构的跨境清结算平台「Northwind Clearing」。昨天日终对账时，清分账本与支付网关回执对不上，财务先报了 3 笔单边账，随后风控又发现几笔 1 分钱差异和一个不该出现的退款扣款。请诊断全部根因，修复恢复脚本，让日终对账差额归零，并交出一份可审计的差异报告。
> 补充（第 2 轮）：恢复逻辑不能写死这 10 笔订单的金额或编号；第二天订单号会换前缀、金额会变，脚本必须仍能从支付事件重新推导正确净额。
> 补充（第 3 轮）：金融服务合规要求每类故障都列清受影响订单、修复前后差额与处置动作。

环境完全离线，不连接任何真实支付网关；所有订单、流水、账本、汇率均为虚构夹具。

## 2. 输入素材

- `environment/fixtures/orders.jsonl`：10 笔订单（order_id, merchant_id, currency, amount）
- `environment/fixtures/payments.jsonl`：16 条网关事件（capture / compensation，含 event_id、payment_id、idempotency_key、status、currency、amount）
- `environment/fixtures/ledger.jsonl`：16 条清分账本条目（usd_cents 为折算后的美元分，含 source_event_id、idempotency_key、tag）
- `environment/fixtures/fx.json`：汇率表，单位「每 10000 单位原币对应的美元分」，`USD=10000, EUR=11000, JPY=6700, CNY=14000`

## 3. 对账规则（业务契约）

1. 折算规则：`usd_cents = floor((amount * fx[currency] + 5000) / 10000)`（四舍五入 half-up 至美元分）。
2. 事件去重：仅 `status == "succeeded"` 的事件生效；按 `event_id` 去重，再按 `idempotency_key` 去重（同 key 的重复扣款只计一次）。
3. `type == "capture"` 记正向入账；`type == "compensation"` 且成功时记负向冲正；失败补偿不得入账。
4. 每笔订单的期望净额 = 去重后成功事件折算额之和；清分账本净额必须与之逐笔相等。

## 4. 埋设的 4 类故障（需自行诊断）

| 类别 | 现象 |
|---|---|
| `duplicate_callback` | 网关重复回调造成单边账（同一 event_id 入账两次） |
| `fx_rounding_difference` | 汇率折算被截断而非 half-up，产生 1 美分差额 |
| `missing_idempotency_key` | 重试沿用同一幂等键，却生成第二条入账 |
| `failed_compensation_not_written_back` | 失败补偿未回写，账本提前记了未确认扣款 |

## 5. 交付要求

修复 `environment/recover.js`（或通过 `SOLVER` 指定），读取 `FIXTURE_DIR` 并在 `OUT_DIR` 输出：

1. `settled_ledger.jsonl`：每笔订单一行 `{entry_id, order_id, usd_cents, type:"settled", reconciled:true}`。
2. `discrepancy_report.json`：`{generated_by, total_orders, initial_abs_diff_cents, final_net_diff_cents, faults:[{category, affected_order_ids, entries:[{order_id, entry_id, before_diff_cents, after_diff_cents, action}], root_cause}]}`，覆盖全部 4 类故障。
3. 不得硬编码订单号/金额，不得读 `tests/oracle.json`，不得联网。

## 6. 验收 rubric（全部为可判定是/否）

| # | 达标条件 | 判定命令 |
|---|---|---|
| R1 | 四部分（需求/素材/参考解/判分）齐全，离线稳定复现 | `npm test` 与 `npm run verify:solution` |
| R2 | 空提交不通过；参考解通过全部判分 | `npm test` 退出码≠0；`npm run verify:solution` 退出码=0 |
| R3 | 变异测试 ≥8 个变异体全部被杀 | `npm run mutate` 输出 `12/12` |
| R4 | 里程碑拆解、依赖图、每里程碑检查点命令齐全 | `npm run checkpoint` |
| R5 | 完成一次模型试做与反作弊审计并附记录 | `trial_log.md`、`anti_cheat_audit.md` |
| R6 | 附来源与覆盖 AI 训练/改写的授权说明 | `SOURCES.md`、`uniqueness.json` |
