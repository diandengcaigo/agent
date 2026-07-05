# PAAC-129 Audit / Trace / Cost Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-129` 收成一张现场操作手册。
这页只处理三件事：

1. 怎么看当前的 usage 和 audit 是否可复核。
2. 怎么把 trace cost 估算成可填报的口径。
3. 什么时候要把“本地估算”与“真实账单”严格分开。

## 当前实现

- [`docs/paac-audit-trace-cost.md`](./paac-audit-trace-cost.md)
- [`src/server/usage-summary.ts`](../src/server/usage-summary.ts)
- [`src/server/audit-trace-cost-gate.ts`](../src/server/audit-trace-cost-gate.ts)
- [`src/app/api/usage/summary/route.ts`](../src/app/api/usage/summary/route.ts)
- [`src/app/api/paac/audit-trace-cost-gate/route.ts`](../src/app/api/paac/audit-trace-cost-gate/route.ts)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 `Audit / trace / cost gate` 与 `Trace cost estimate`。
3. 打开 [`/audit`](/audit) 确认审计页可读。
4. 打开 [`/api/usage/summary`](/api/usage/summary) 和 [`/api/paac/audit-trace-cost-gate`](/api/paac/audit-trace-cost-gate) 复核 JSON。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Usage visibility | `已收口` | `/api/usage/summary` | token usage 可复核 |
| Audit visibility | `已收口` | `/audit` | 审计视图可复核 |
| Trace cost model | `已收口` | `src/server/audit-trace-cost-gate.ts` | 本地估算可复核 |
| Control surface link | `已收口` | `/management/paac` | 控制面直达可复核 |
| Gate JSON | `已收口` | `/api/paac/audit-trace-cost-gate` | 门禁 JSON 可复核 |

## 成本口径

| 输入 | 权重（micros） | 说明 |
|---|---|---|
| input token | 1 | 用于本地 trace 成本估算 |
| output token | 2 | 用于本地 trace 成本估算 |
| cache read token | 0 | 暂不计入本地 trace 成本 |
| cache creation token | 1 | 用于本地 trace 成本估算 |

## 判定口径

- `pass` 只表示本地视图、usage 和 cost 模型能被复核。
- `warn` 只表示缺少真实账单、历史 usage 不足或审计镜像不完整。
- `fail` 表示 `/audit`、usage 聚合或门禁 JSON 不可用。

## 失败处理

- `audit` 视图缺失，先修 `/audit` 页面和 task event 读取。
- usage 为空，先检查 token usage 是否落库。
- 成本估算不稳定，先核对 all-time usage 口径和 token 权重。

## 不做的事

- 不把本地估算写成正式账单。
- 不把 `warn` 误写成外部结算系统已接入。
- 不在没有 usage 证据时硬填成本数值。

## 验收模板

- [x] `/api/usage/summary` 可返回 JSON。
- [x] `/api/paac/audit-trace-cost-gate` 可返回 gate JSON。
- [x] `/management/paac` 可看到 usage trace、`/audit` 跳转和 cost 估算。
- [x] `/audit` 可继续作为 task event 审计页。
- [x] 成本口径明确标注为本地估算，而不是正式账单。

## 关联

- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
