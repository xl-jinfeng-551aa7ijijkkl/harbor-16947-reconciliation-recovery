# 各里程碑检查点命令

在题包根目录执行（Node 20+，零安装）：

```bash
npm run checkpoint -- M1    # 夹具语法与 4 类故障标签核验
npm run checkpoint -- M2    # 空提交 starter 必须判分失败
npm run checkpoint -- M3    # 参考解 MAIN.C1/C2 全绿
npm run checkpoint -- M4    # MUTATION_REPORT.md 显示 12/12 全杀
npm run checkpoint -- M5    # 确定性复跑 + 留出扰动复测通过
npm run checkpoint -- M6    # SHA-256 清单复算 + SOURCES.md 授权范围
npm run checkpoint          # 依次执行 M1..M6
```

补充一键验证命令：

```bash
npm test                    # 空提交判分（预期 FAIL）
npm run verify:solution     # 参考解判分（预期 PASS）
npm run mutate              # 12 个变异体矩阵（预期 12/12 KILLED）
sha256sum -c uniqueness.sha256
```
