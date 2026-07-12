# PAAC-132 Helm Chart Gate

更新时间：2026-07-11

## 目的

把 `PAAC-132` 的 Helm Chart 诉求收束成一张门禁页，明确 chart scaffold、render path 和 deploy path 现在都是真实边界。

## 当前状态

- `charts/agenthub/Chart.yaml`、`charts/agenthub/values.yaml` 和基础 templates 已存在。
- `/api/helm-chart-gate` 返回 gate JSON。
- `/api/helm-chart-deploy` 返回 deploy JSON。
- `/api/paac/helm-chart-gate` 和 `/api/paac/helm-chart-deploy` 只是管理面代理入口。
- `helm lint`、`helm template` 和 `helm install --dry-run` 已成为本地复核链路。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Chart scaffold | `charts/agenthub/Chart.yaml` 存在 | `pass` |
| Values file | `charts/agenthub/values.yaml` 存在 | `pass` |
| Template scaffold | `charts/agenthub/templates/*` 存在 | `pass` |
| Render path | `helm template agenthub charts/agenthub` 可执行 | `pass` |
| Deploy path | `helm install --dry-run=client --debug agenthub charts/agenthub` 可执行 | `pass` |

## 执行顺序

1. 先确认当前仓库仍以本地部署链路为主。
2. 再查看 [`docs/paac-helm-chart.md`](./paac-helm-chart.md) 和 [`docs/paac-helm-chart-operator.md`](./paac-helm-chart-operator.md)。
3. 只要 `charts/agenthub/` 还缺东西，就继续补 scaffold / values / render / deploy。

## 记录规则

- `warn` 表示 Helm boundary 存在，但仍有局部检查未过。
- `pass` 表示 chart、render 和 deploy 都已闭环。

## 验收模板

- [x] `docs/paac-helm-chart.md` 已写清边界和非目标。
- [x] `docs/paac-helm-chart-operator.md` 已写成现场操作手册。
- [x] `docs/paac-helm-chart-gate.md` 可作为门禁说明。
- [x] `/api/helm-chart-gate` 和 `/api/helm-chart-deploy` 可返回 JSON。
- [x] `/management/paac` 不会把 Helm 误写成仍未落地的能力。

## 关联

- [`docs/paac-helm-chart.md`](./paac-helm-chart.md)
- [`docs/paac-helm-chart-operator.md`](./paac-helm-chart-operator.md)
- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
