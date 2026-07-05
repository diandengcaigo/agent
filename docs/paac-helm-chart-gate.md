# PAAC-132 Helm Chart Gate

更新时间：2026-06-28

## 目的

把 `PAAC-132` 的 Helm Chart 诉求收束成一张门禁页，明确当前仓库还没有 chart，也不应把本地部署入口误写成 Kubernetes chart。

## 当前状态

- `charts/agenthub/Chart.yaml` 已存在。
- `charts/agenthub/values.yaml` 已存在。
- `/api/paac/helm-chart-gate` 已存在，可以直接返回 gate JSON。
- `/management/paac` 已有 Helm chart 入口和 gate 面板。
- Helm 相关 render / dry-run install 已可本地复核，但还没有接入当前发布链路。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Chart scaffold | `charts/` 或 `Chart.yaml` 存在 | `pass` |
| Values file | `values.yaml` 存在 | `pass` |
| Render path | chart 可渲染 | `pass` |
| Deploy path | chart 可 dry-run 安装 | `pass` |

## 执行顺序

1. 先确认当前仓库仍以本地部署链路为主。
2. 再查看 [`docs/paac-helm-chart.md`](./paac-helm-chart.md) 和 [`docs/paac-helm-chart-operator.md`](./paac-helm-chart-operator.md)。
3. 如果未来要引入 Helm，再补 scaffold / values / render / deploy。

## 记录规则

- `warn` 表示 Helm 还没进入当前交付形态。
- `pass` 只代表 chart 化后可复核，不代表现在已存在。

## 验收模板

- [x] `docs/paac-helm-chart.md` 已写清边界和非目标。
- [x] `docs/paac-helm-chart-operator.md` 已写成现场操作手册。
- [x] `docs/paac-helm-chart-gate.md` 可作为操作手册。
- [x] `/api/paac/helm-chart-gate` 可返回 gate JSON。
- [x] `/management/paac` 或推进首页不会把 Helm 误写成当前完成项。

## 关联

- [`docs/paac-helm-chart.md`](./paac-helm-chart.md)
- [`docs/paac-helm-chart-operator.md`](./paac-helm-chart-operator.md)
- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
