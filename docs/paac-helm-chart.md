# PAAC-132 Helm Chart Boundary

更新时间：2026-07-11

## 目的

把 Helm 包装边界收成最小、可验收、可追踪的实现面。
这页只回答三件事：

1. 现在仓库里的 Helm chart 到底管什么。
2. 哪些东西已经做成了真实边界，而不是口头计划。
3. 哪些东西仍然不属于当前交付面。

## 当前边界

- `charts/agenthub/` 是当前 Helm chart 的唯一入口。
- `/api/helm-chart-gate` 返回 chart gate JSON。
- `/api/helm-chart-deploy` 返回 chart deploy JSON。
- `/api/paac/helm-chart-gate` 和 `/api/paac/helm-chart-deploy` 只是管理面代理入口。

## 已落地

| 项目 | 状态 | 证据 |
|---|---|---|
| Chart scaffold | 已落地 | `charts/agenthub/Chart.yaml` |
| Values file | 已落地 | `charts/agenthub/values.yaml` |
| Templates | 已落地 | `charts/agenthub/templates/*.yaml` |
| Gate JSON | 已落地 | `/api/helm-chart-gate` |
| Deploy JSON | 已落地 | `/api/helm-chart-deploy` |

## 不做的事

- 不把 Helm chart 扩展成多环境 GitOps 平台。
- 不把当前本地交付链路替换成集群专用部署流。
- 不在 chart boundary 页里重复 gate / operator 的细节。

## 现场入口

- [`docs/paac-helm-chart-gate.md`](./paac-helm-chart-gate.md)
- [`docs/paac-helm-chart-operator.md`](./paac-helm-chart-operator.md)

