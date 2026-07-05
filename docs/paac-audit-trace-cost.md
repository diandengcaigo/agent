# PAAC-129 Audit / Trace / Cost Execution Form

更新时间：2026-06-28

## 用途

这是一张现场执行页。
它用来把 `/audit`、usage trace 和本地成本估算收成一条可执行的运营闭环。

## 适用范围

- `/management/paac` 的 audit / trace / cost 面板。
- `/audit` 审计页。
- `/api/usage/summary` 产生的 token usage 统计。
- `/api/paac/audit-trace-cost-gate` 产生的门禁 JSON。

## 执行表

| 项目 | 状态 | 现场填写 | 证据 | 备注 |
|---|---|---|---|---|
| Usage visibility | [x] | `已收口` | `/api/usage/summary` | `all-time usage 可复核` |
| Audit visibility | [x] | `已收口` | `/audit` | `task event 审计页可复核` |
| Trace cost model | [x] | `已收口` | `src/server/audit-trace-cost-gate.ts` | `本地估算口径已固定` |
| Control surface link | [x] | `已收口` | `/management/paac` | `控制面直达可复核` |
| Gate JSON | [x] | `已收口` | `/api/paac/audit-trace-cost-gate` | `门禁 JSON 可复核` |

## 成本口径

| 输入 | 权重（micros） | 说明 |
|---|---|---|
| input token | 1 | 用于本地 trace 成本估算 |
| output token | 2 | 用于本地 trace 成本估算 |
| cache read token | 0 | 暂不计入本地 trace 成本 |
| cache creation token | 1 | 用于本地 trace 成本估算 |

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 `Audit / trace / cost gate`。
3. 打开 [`/audit`](/audit) 确认审计视图可读。
4. 打开 [`/api/paac/audit-trace-cost-gate`](/api/paac/audit-trace-cost-gate) 复核门禁 JSON。
5. 记录 all-time usage 估算成本。

## 判定规则

- `pass` 只表示本地视图、usage 和 cost 模型能被复核。
- `warn` 只表示缺少真实账单、历史 usage 不足或审计镜像不完整。
- `fail` 表示 `/audit`、usage 聚合或门禁 JSON 不可用。

## 失败处理

- `audit` 视图缺失，先修 `/audit` 页面和 task event 读取。
- usage 为空，先检查 token usage 是否落库。
- 成本估算不稳定，先核对 all-time usage 口径和 token 权重。

## 验收模板

- [x] `/api/usage/summary` 可返回 JSON。
- [x] `/api/paac/audit-trace-cost-gate` 可返回 gate JSON。
- [x] `/management/paac` 可看到 usage trace、`/audit` 跳转和 cost 估算。
- [x] `/audit` 可继续作为 task event 审计页。
- [x] 成本口径明确标注为本地估算，而不是正式账单。

## 关联

- [`docs/paac-audit-trace-cost-operator.md`](./paac-audit-trace-cost-operator.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
