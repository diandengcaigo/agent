# PAAC-137 SPIRE Gate

更新时间：2026-06-28

## 目的

把 `PAAC-137` 的工作负载身份诉求收束成一张门禁页，明确当前仓库还没有 SPIRE，也不应把本地 identity 写成工作负载身份平台完成。

## 当前状态

- 本地 agent / tenant / release identity 边界已存在。
- SPIRE 控制器未接入。
- SPIFFE / workload certificate wiring 未接入。
- 工作负载身份迁移尚未开始。
- `/api/paac/spire-gate` 已存在，可以直接返回 gate JSON。
- `/management/paac` 已有 SPIRE gate 面板。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Local identity boundary | 本地 identity 边界可复核 | `pass` |
| Tenant / release identity | 租户与发布身份可复核 | `pass` |
| Workload identity controller | SPIRE 存在 | `warn` |
| mTLS binding plan | 迁移计划已文档化 | `warn` |

## 执行顺序

1. 先确认当前仓库仍以本地 identity 为主。
2. 再查看 [`docs/paac-spire.md`](./paac-spire.md) 和 [`docs/paac-spire-operator.md`](./paac-spire-operator.md)。
3. 如果未来要上工作负载身份，再补 controller / cert / rollout。

## 记录规则

- `pass` 只表示本地 identity 边界可复核。
- `warn` 只表示 SPIRE 还没进入当前交付形态。

## 验收模板

- [x] `docs/paac-spire.md` 已写清边界和非目标。
- [x] `docs/paac-spire-operator.md` 已写成现场操作手册。
- [x] `docs/paac-spire-gate.md` 可作为操作手册。
- [x] `/api/paac/spire-gate` 可返回 gate JSON。
- [x] `/management/paac` 或推进首页不会把工作负载身份误写成当前完成项。

## 关联

- [`docs/paac-spire.md`](./paac-spire.md)
- [`docs/paac-spire-operator.md`](./paac-spire-operator.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
