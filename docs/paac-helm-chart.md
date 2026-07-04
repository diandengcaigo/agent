# PAAC-132 Helm Chart Boundary

更新时间：2026-06-28

## 目的

把 Helm Chart 这条部署线的边界先固定下来，明确当前仓库为什么还没有引入 chart，以及后续什么时候才应该引入。

## 当前现实

- 当前仓库的部署入口仍然以本地 dev / compose / server build 为主。
- `charts/agenthub/Chart.yaml`、`charts/agenthub/values.yaml` 和基础 templates 已存在，但它们只是 scaffold。
- 现阶段还没有把 Helm 作为默认交付形态，也没有把 chart 接入当前发布链路。

## 决策

1. 当前仓库继续不引入 Helm Chart 作为默认交付产物。
2. Helm 只作为未来部署形态扩展选项，不作为当前完成条件。
3. 只有当需要统一 K8s 部署、values 管理和集群安装流程时，再开始 chart 化。

## 需要 chart 的场景

- 需要在多个集群/环境复用部署配置。
- 需要标准化 K8s 安装、升级和回滚。
- 需要把本地 compose / server build 以外的部署路径固定下来。

## 不做的事情

- 不把没有 chart 的仓库误写成已经支持 Helm。
- 不为了 chart 化提前引入新的集群依赖。
- 不把文档写成实际部署产物。

## 推荐顺序

1. 保持本地 compose / server build 作为当前交付形态。
2. 如果后续真的要进 K8s，再先补 render / deploy / upgrade / rollback 验证。
3. 再考虑统一 values、模板和 rollout 约束。

## 关联

- [`docs/paac-helm-chart-operator.md`](./paac-helm-chart-operator.md)
- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx)
