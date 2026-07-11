# PAAC-132 Helm Chart Operator Guide

更新时间：2026-07-11

## 目标

把 `PAAC-132` 收成一张现场操作手册。
这页只回答三件事：

1. 当前 chart boundary 包含什么。
2. 什么时候才应该把部署形态切到 Helm。
3. chart 化之前要先确认哪些 values、render 和 deploy 边界。

## 当前实现

- [`docs/paac-helm-chart.md`](./paac-helm-chart.md)
- [`docs/paac-helm-chart-gate.md`](./paac-helm-chart-gate.md)
- [`src/app/api/helm-chart-gate/route.ts`](../src/app/api/helm-chart-gate/route.ts)
- [`src/app/api/helm-chart-deploy/route.ts`](../src/app/api/helm-chart-deploy/route.ts)
- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
- [`charts/agenthub/Chart.yaml`](../charts/agenthub/Chart.yaml)
- [`charts/agenthub/values.yaml`](../charts/agenthub/values.yaml)
- [`src/app/api/paac/helm-chart-gate/route.ts`](../src/app/api/paac/helm-chart-gate/route.ts)
- [`src/app/api/paac/helm-chart-deploy/route.ts`](../src/app/api/paac/helm-chart-deploy/route.ts)

## 现场步骤

1. 先确认当前仓库仍以本地 dev / compose / server build 为主。
2. 打开 [`docs/paac-helm-chart-gate.md`](./paac-helm-chart-gate.md) 复核门禁。
3. 打开 [`docs/paac-helm-chart.md`](./paac-helm-chart.md) 复核边界和非目标。
4. 只要 `charts/agenthub/Chart.yaml`、`values.yaml` 或 templates 缺失，就继续把状态写成 `warn`。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Chart scaffold | `pass` | `charts/agenthub/Chart.yaml` | scaffold 已存在 |
| Values file | `pass` | `charts/agenthub/values.yaml` | 基础 values 已存在 |
| Template scaffold | `pass` | `charts/agenthub/templates/*.yaml` | 基础 templates 已存在 |
| Gate JSON | `pass` | `/api/helm-chart-gate` | 门禁 JSON 已接入 |
| Deploy JSON | `pass` | `/api/helm-chart-deploy` | deploy JSON 已接入 |
| Render path | `pass` | `helm template agenthub charts/agenthub` | 本机已验证 chart 可渲染 |
| Deploy path | `pass` | `helm install --dry-run=client --debug agenthub charts/agenthub` | 本机已验证 dry-run 安装 |
| Local deploy baseline | `pass` | `docs/paac-helm-chart-gate.md` | 当前仍以本地部署为主 |

## 判定口径

- `pass` 只表示 chart 化后可复核。
- `warn` 只表示 Helm boundary 还没完全闭环。
- `fail` 表示本地部署边界本身不可复核。

## 不做的事

- 不把没有 chart 的仓库误写成已经支持 Helm。
- 不为了 chart 化提前引入新的集群依赖。
- 不把文档写成实际部署产物。

## 什么时候升级到 Helm

- 需要在多个集群/环境复用部署配置。
- 需要标准化 K8s 安装、升级和回滚。
- 需要把本地 compose / server build 以外的部署路径固定下来。

## 验收模板

- [x] `docs/paac-helm-chart.md` 已写清边界和非目标。
- [x] `docs/paac-helm-chart-gate.md` 已写清门禁与执行顺序。
- [x] `/management/paac` 或推进首页不会把 Helm 误写成当前完成项。

## 关联

- [`docs/paac-helm-chart.md`](./paac-helm-chart.md)
- [`docs/paac-helm-chart-gate.md`](./paac-helm-chart-gate.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
