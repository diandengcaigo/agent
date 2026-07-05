# PAAC-140 GitOps / Argo Rollouts Boundary

更新时间：2026-06-28

## 目的

把 GitOps / Argo Rollouts 这条渐进发布线的边界先固定下来，避免把当前本地发布基线误写成已经具备 GitOps 驱动的渐进发布。

## 当前现实

- 当前仓库仍以本地 compose / server build / release gate 为主。
- 目前没有 GitOps controller，也没有 Argo Rollouts 资源。
- 当前发布证据主要来自本地 release run、runbook 和门禁页。

## 决策

1. 当前仓库继续不引入 GitOps / Argo Rollouts 作为默认发布形态。
2. GitOps / Argo Rollouts 只作为未来渐进发布选项，不作为当前完成条件。
3. 只有当部署栈已经稳定并且需要分批发布、金丝雀或自动回滚时，再开始 rollout 化。

## 需要 rollout 的场景

- 需要渐进式流量切换。
- 需要把发布声明式地放入 Git 仓库。
- 需要统一环境晋级、回滚和发布审批流程。

## 不做的事情

- 不把当前本地 release gate 误写成 GitOps 发布。
- 不为了 rollout 化提前引入 controller 依赖。
- 不把文档写成已经存在的渐进发布栈。

## 推荐顺序

1. 保持本地 release run 和 freeze baseline 作为当前发布基线。
2. 如果后续真的要做 GitOps，再先写 rollout 边界和资源清单。
3. 再考虑把发布、审批和回滚串成声明式流程。

## 关联

- [`docs/paac-gitops-rollouts-operator.md`](./paac-gitops-rollouts-operator.md)
- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
- [`docs/paac-v6.0-baseline-release.md`](./paac-v6.0-baseline-release.md)
- [`docs/paac-freeze-baseline.md`](./paac-freeze-baseline.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
