# PAAC-140 GitOps / Argo Rollouts Evidence Ledger

更新时间：2026-06-28

## 目的

把 `PAAC-140` 的渐进发布证据单独收口，区分当前本地发布证据和未来 GitOps / Argo Rollouts 的平台证据。

## 证据分层

| 层级 | 说明 | 当前状态 |
|---|---|---|
| Local release gate | 本地 release gate 可复核 | `pass` |
| Freeze baseline | 冻结基线可复核 | `pass` |
| Delivery dossier | 交付 dossier 可复核 | `pass` |
| GitOps controller | controller 证据 | `warn` |
| Rollout resource | rollout 资源证据 | `warn` |

## 可点击证据

- [`docs/paac-v6.0-baseline-release.md`](./paac-v6.0-baseline-release.md)
- [`docs/paac-freeze-baseline.md`](./paac-freeze-baseline.md)
- [`docs/runbooks/paac-release-gate.md`](./runbooks/paac-release-gate.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-gitops-rollouts-operator.md`](./paac-gitops-rollouts-operator.md)
- [`docs/paac-gitops-rollouts.md`](./paac-gitops-rollouts.md)
- [`docs/paac-gitops-rollouts-gate.md`](./paac-gitops-rollouts-gate.md)

## 现场复核顺序

1. 打开 [`/management/paac`](/management/paac)。
2. 看 release / acceptance / dossier / freeze 入口。
3. 打开 [`docs/paac-gitops-rollouts-gate.md`](./paac-gitops-rollouts-gate.md) 复核门禁。
4. 如果未来引入 GitOps，再补 controller 和 rollout 证据。

## 记录模板

| 证据项 | 结果 | 说明 |
|---|---|---|
| Local release gate | `pass` | `已收口` |
| Freeze baseline | `pass` | `已收口` |
| Delivery dossier | `pass` | `已收口` |
| GitOps controller | `warn` | `未接入` |
| Rollout resource | `warn` | `未接入` |

## 结论口径

- `pass` 只表示本地发布证据可复核。
- `warn` 只表示 GitOps / Argo Rollouts 尚未接入。
- 任何没有证据入口的渐进发布说明，都不算完成。
