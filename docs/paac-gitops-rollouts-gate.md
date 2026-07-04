# PAAC-140 GitOps / Argo Rollouts Gate

更新时间：2026-06-28

## 目的

把 `PAAC-140` 的渐进发布诉求收束成一张门禁页，明确当前仓库还没有 GitOps / Argo Rollouts，也不应把本地 release gate 误写成渐进发布完成。

## 当前状态

- GitOps controller 未接入。
- Argo Rollouts 资源未接入。
- 本地 release gate / freeze / dossier 仍是当前发布证据。
- `/api/paac/gitops-rollouts-gate` 已存在，可以直接返回 gate JSON。
- `/management/paac` 已提供 GitOps / Argo Rollouts 入口，便于现场复核。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| GitOps controller | controller 存在 | `warn` |
| Rollout resource | rollout 资源存在 | `warn` |
| Declarative release path | Git 仓库里有发布编排 | `warn` |
| Local release gate | 本地 release gate 可复核 | `pass` |

## 执行顺序

1. 先确认当前仓库仍以本地 release gate 为主。
2. 再查看 [`docs/paac-gitops-rollouts.md`](./paac-gitops-rollouts.md) 和 [`docs/paac-gitops-rollouts-operator.md`](./paac-gitops-rollouts-operator.md)。
3. 如果未来要引入 GitOps，再补 controller / rollout / release 编排。

## 记录规则

- `warn` 表示 GitOps 还没进入当前交付形态。
- `pass` 只代表本地发布门禁可复核，不代表 GitOps 已上线。

## 验收模板

- [x] `docs/paac-gitops-rollouts.md` 已写清边界和非目标。
- [x] `docs/paac-gitops-rollouts-operator.md` 已写成现场操作手册。
- [x] `docs/paac-gitops-rollouts-gate.md` 可作为操作手册。
- [x] `/api/paac/gitops-rollouts-gate` 可返回 gate JSON。
- [x] `/management/paac` 可直接查看 GitOps 门禁入口。
- [x] `/management/paac` 不会把 GitOps 误写成当前完成项。

## 关联

- [`docs/paac-gitops-rollouts.md`](./paac-gitops-rollouts.md)
- [`docs/paac-gitops-rollouts-operator.md`](./paac-gitops-rollouts-operator.md)
- [`docs/paac-v6.0-baseline-release.md`](./paac-v6.0-baseline-release.md)
- [`docs/paac-freeze-baseline.md`](./paac-freeze-baseline.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
