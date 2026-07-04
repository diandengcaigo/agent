# PAAC Long-Horizon Ops Runbook

更新时间：2026-06-29

## 目标

把长时间运行的 AgentHub / PAAC 会话收束为可停止、可清理、可交接的状态。

## 入口

- [`/api/paac/long-horizon-ops`](/api/paac/long-horizon-ops)
- [`docs/runbooks/paac-validation-cleanup.md`](./paac-validation-cleanup.md)
- [`docs/runbooks/paac-release-gate.md`](./paac-release-gate.md)
- [`docs/runbooks/paac-support-handover.md`](./paac-support-handover.md)

## 使用顺序

1. 先看 `/api/paac/long-horizon-ops` 的 stop summary。
2. 如果 `stopState` 是 `NEEDS_CLEANUP`，先按 summary 里的 `cleanupTargets` 处理 active runs、workflows、handoffs 和可补偿副作用。
3. 再跑 [`pnpm validation:cleanup`](../../README.md) 的 dry-run，确认只会清理验证残留。
4. 最后复查 support pack 和 release gate，确认能安全停机。

## 停止条件

当满足以下条件时，可以停：

- 没有 active runs。
- 没有 active durable workflows。
- 没有 pending handoffs。
- 没有 recoverable side effects。
- 没有 prepared workflow migrations。
- runbook、support pack 和 cleanup 入口都完整。

## 验收

- API 返回 `READY_TO_STOP` 时，说明当前长时域运行已经收口。
- API 返回 `NEEDS_CLEANUP` 时，必须先处理 cleanupTargets，再考虑停止。
