# PAAC Operations Runbooks

更新时间：2026-06-28

## 目的

把 AgentHub / PAAC 当前阶段的核心运维和交付手册收束到一页，方便按固定顺序执行、复核和交接。

## 核心 Runbooks

| Runbook | 作用 |
|---|---|
| [`local-dev-server.md`](./local-dev-server.md) | 本地开发、健康检查、SQLite ABI 修复、验证和清理。 |
| [`real-agent-smoke.md`](./real-agent-smoke.md) | 真实 agent 交接和 blocker smoke。 |
| [`paac-enterprise-acceptance.md`](./paac-enterprise-acceptance.md) | 企业验收执行手册。 |
| [`paac-delivery-dossier.md`](./paac-delivery-dossier.md) | 交付 dossier 和冻结检查手册。 |
| [`paac-backup-restore.md`](./paac-backup-restore.md) | 备份、预览恢复、确认恢复手册。 |
| [`paac-release-gate.md`](./paac-release-gate.md) | 发布门禁、验证和收口手册。 |
| [`paac-support-handover.md`](./paac-support-handover.md) | 支持包、交接和已知限制手册。 |
| [`paac-provider-smoke.md`](./paac-provider-smoke.md) | provider smoke readiness 和 gated smoke 手册。 |
| [`paac-e3-staging-acceptance.md`](./paac-e3-staging-acceptance.md) | 外部 staging 验收手册。 |
| [`paac-e3-staging-checklist.md`](./paac-e3-staging-checklist.md) | 外部 staging 结果填写模板。 |
| [`paac-compose-deploy.md`](./paac-compose-deploy.md) | Docker Compose 本地部署与镜像验证手册。 |
| [`paac-validation-cleanup.md`](./paac-validation-cleanup.md) | 验证数据清理和回收手册。 |
| [`paac-long-horizon-ops.md`](./paac-long-horizon-ops.md) | 长时域运行停止条件和收口手册。 |

## 使用顺序

1. 本地开发与健康检查先看 [`local-dev-server.md`](./local-dev-server.md)。
2. 真实交接和 blocker smoke 看 [`real-agent-smoke.md`](./real-agent-smoke.md)。
3. 企业验收和交付 dossier 看对应 PAAC runbook。
4. 发布前后、恢复后、交接后、长时域收口前都要回到这个目录页复核。
