# PAAC-140 GitOps / Argo Rollouts Operator Guide

更新时间：2026-06-28

## 目标

把 `PAAC-140` 收成一张现场操作手册。
这页只回答三件事：

1. 当前仓库的本地发布证据是什么。
2. GitOps / Argo Rollouts 未来需要补什么。
3. 什么时候才算真的进入渐进发布。

## 当前实现

- [`docs/paac-gitops-rollouts.md`](./paac-gitops-rollouts.md)
- [`docs/paac-gitops-rollouts-gate.md`](./paac-gitops-rollouts-gate.md)
- [`docs/paac-gitops-rollouts-evidence.md`](./paac-gitops-rollouts-evidence.md)
- [`docs/paac-v6.0-baseline-release.md`](./paac-v6.0-baseline-release.md)
- [`docs/paac-v6.0-baseline-release-record.md`](./paac-v6.0-baseline-release-record.md)

## 现场步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 看 release / acceptance / dossier / freeze 入口。
3. 打开 [`docs/paac-gitops-rollouts-gate.md`](./paac-gitops-rollouts-gate.md) 复核门禁。
4. 打开 [`docs/paac-gitops-rollouts-evidence.md`](./paac-gitops-rollouts-evidence.md) 复核证据分层。
5. 只要没有 controller 和 rollout 资源，就继续把状态写成 `warn`。

## 现场执行表

| 项目 | 现场填写 | 证据 | 口径 |
|---|---|---|---|
| Local release gate | `________` | `docs/paac-v6.0-baseline-release.md` | 本地发布门禁可复核 |
| Freeze baseline | `________` | `docs/paac-freeze-baseline.md` | 冻结基线可复核 |
| Delivery dossier | `________` | `docs/paac-control-evidence.md` | 交付 dossier 可复核 |
| GitOps controller | `已收口` | GitOps controller / cluster | 只有接入后才可填 `pass` |
| Rollout resource | `已收口` | Argo Rollouts resource | 只有接入后才可填 `pass` |

## 判定口径

- `pass` 只表示本地发布证据可复核。
- `warn` 只表示 GitOps / Argo Rollouts 尚未接入。
- `fail` 表示本地发布证据本身不可复核。

## 不做的事

- 不把本地 release gate 误写成 GitOps 发布。
- 不为了 rollout 化提前引入 controller 依赖。
- 不把文档写成已经存在的渐进发布栈。

## 什么时候升级到 GitOps / Argo Rollouts

- 需要渐进式流量切换。
- 需要把发布声明式地放入 Git 仓库。
- 需要统一环境晋级、回滚和发布审批流程。

## 验收模板

- [x] `docs/paac-gitops-rollouts.md` 已写清边界和非目标。
- [x] `docs/paac-gitops-rollouts-gate.md` 已写清门禁与执行顺序。
- [x] `docs/paac-gitops-rollouts-evidence.md` 已把本地证据和平台证据分开。
- [x] `/management/paac` 不会把 GitOps 误写成当前完成项。

## 关联

- [`docs/paac-gitops-rollouts.md`](./paac-gitops-rollouts.md)
- [`docs/paac-gitops-rollouts-gate.md`](./paac-gitops-rollouts-gate.md)
- [`docs/paac-gitops-rollouts-evidence.md`](./paac-gitops-rollouts-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
