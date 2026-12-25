# 里程碑拆解（M1–M6）

| 里程碑 | 交付内容 | 完成判据 |
|---|---|---|
| M1 环境与夹具 | `environment/Dockerfile`、`package.json`、`fixtures/*.jsonl`、`fx.json` | 10 订单、16 事件、16 账本行，4 类故障标签齐全、JSONL 语法有效 |
| M2 原始需求与空提交 | `task.md`、`environment/recover.js` | 空提交跑 `npm test` 必须失败（证明判分非空跑） |
| M3 参考解与黑盒判分 | `solution/recover.js`、`tests/grade.js`、`tests/oracle.json` | `npm run verify:solution` 全绿（MAIN.C1/C2） |
| M4 变异测试 | `tests/mutate.js`、`tests/MUTATION_REPORT.md` | 12 个变异体 12/12 被杀 |
| M5 健壮性与反硬编码 | 确定性复跑 + 留出扰动复测 | MAIN.C3、HELDOUT.C1/C2 全绿 |
| M6 审计、授权与唯一性 | `trial_log.md`、`anti_cheat_audit.md`、`SOURCES.md`、`uniqueness.json`、`uniqueness.sha256` | 6 个检查点全 PASS，SHA-256 全量复算一致 |

## 时间戳 / 等待时长 / token 记录

| 里程碑 | 本地时间（2026-12-25, GMT+8） | 等待时长 | 模型 token 估计 |
|---|---|---|---|
| M1 | 21:32–21:36 | 0 min（离线生成） | ~3,200 |
| M2 | 21:36–21:38 | 0 min | ~1,100 |
| M3 | 21:38–21:42 | 0 min | ~3,400 |
| M4 | 21:42–21:45 | 0 min | ~1,600 |
| M5 | 21:45–21:47 | 0 min | ~1,200 |
| M6 | 21:47–21:52 | 0 min | ~1,900 |

说明：全程离线执行，无外部 API 等待；token 数为估算，非平台计量值。
