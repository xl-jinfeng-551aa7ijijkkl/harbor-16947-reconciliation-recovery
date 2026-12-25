# 来源与授权说明

## 素材与代码来源

- 本 Harbor 题包的全部内容——任务说明、订单/支付/账本夹具、汇率表、参考解、判分测试、变异测试脚本、里程碑与审计文档——均由本项目原创生成，不复制任何真实生产数据、支付网关报文、账户信息、有效凭证或第三方专有内容。
- 汇率数值（USD/EUR/JPY/CNY）为便于算术核对而设定的整数教学用比例，不代表任何时点真实市场汇率。
- 代码仅依赖 Node.js 标准库（`fs`、`path`、`os`、`child_process`、`crypto`），零外部 npm 包；Docker 基础镜像为官方 `node:20-alpine`（MIT/Apache-2.0 等上游许可）。

## 授权范围

本题包全部原创内容以 **CC0 1.0 Universal + MIT 双许可** 发布：允许任何主体（包括 AI 模型训练与评测）自由复制、修改、改写、二次分发与商业化使用，无需署名，不附加限制。

## 唯一性声明

- 场景标签：`B4 / 故障诊断与恢复 / 支付清结算 / #07934`（对应 ClawHunt #16947）。
- 题包内 `task.md`、`environment/fixtures/*`、`solution/recover.js`、`tests/*` 均为针对本单独立新作，不与其他单共享任何文件或测试脚本。
- `uniqueness.json` 记录场景标签与全部交付文件 SHA-256；`uniqueness.sha256` 可用 `sha256sum -c uniqueness.sha256` 复算。
