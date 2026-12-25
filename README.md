# 对账差异与单边账恢复 Harbor 环境

- 场景标签（唯一）：`B4 / 故障诊断与恢复 / 支付清结算 / #07934`
- 对应 ClawHunt 订单：#16947（bid 123980）
- 运行要求：Node 20+（零外部 npm 依赖、全离线）；可选 Docker（`node:20-alpine`）

## 一键复现

```bash
npm test                                  # 空提交（starter）判分：必须失败
npm run verify:solution                   # 参考解判分：必须全绿
npm run mutate                            # 12 个变异体矩阵：12/12 全杀
npm run checkpoint -- M1                  # 逐里程碑检查点（M1..M6）
python3 -c "import hashlib,sys;print(hashlib.sha256(open(sys.argv[1],'rb').read()).hexdigest())" solution/recover.js
sha256sum -c uniqueness.sha256            # 唯一性清单复算
```

Docker 环境（等价于上面的 `npm test`）：

```bash
docker build -t harbor-settle -f environment/Dockerfile .
docker run --rm harbor-settle npm test
```

## 目录结构

| 文件 | 作用 |
|---|---|
| `task.md` | 原始需求（含多轮演进）、输入素材说明、交付格式、验收 rubric |
| `environment/Dockerfile`、`package.json` | 离线可复现环境 |
| `environment/fixtures/*.jsonl`、`fx.json` | 订单、支付回调、清分账本、汇率表（原创虚构） |
| `environment/recover.js` | 空提交骨架（不修复故障） |
| `solution/recover.js` | 参考解：从支付事件推导期望、分类四类故障、输出恢复账本与差异报告 |
| `tests/grade.js` | 黑盒判分（含确定性 + 留出扰动复测） |
| `tests/mutate.js`、`tests/MUTATION_REPORT.md` | 变异测试与矩阵 |
| `tests/checkpoint.js` | M1..M6 检查点 |
| `MILESTONES.md`、`DEPENDENCIES.md`、`CHECKPOINTS.md` | 里程碑拆解、依赖图、检查点命令 |
| `trial_log.md`、`anti_cheat_audit.md` | 真实模型试做记录与反作弊审计 |
| `SOURCES.md`、`uniqueness.json`、`uniqueness.sha256` | 来源授权与场景唯一性 |

> 注：本机无 Docker 守护进程，`npm test` / `npm run verify:solution` / `npm run mutate` / `npm run checkpoint` 均在 Node v22.23.4 实跑；Dockerfile 使用官方 `node:20-alpine` 与零外部依赖，无网络调用。
