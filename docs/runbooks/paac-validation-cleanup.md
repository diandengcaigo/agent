# PAAC Validation Cleanup Runbook

更新时间：2026-06-28

## 目的

清理本地验证数据，避免 acceptance / smoke / cleanup 之间留下混淆结果。

## 预览清理

```powershell
$env:AGENTHUB_DATA_DIR="E:\bitdance-agenthub\.agenthub-data"
pnpm validation:cleanup
```

## 执行清理

```powershell
$env:AGENTHUB_DATA_DIR="E:\bitdance-agenthub\.agenthub-data"
pnpm validation:cleanup -- --apply
```

## 预期结果

- 预览阶段只列出匹配项，不删除数据。
- 执行阶段只删除临时验证数据，不碰本地绑定 workspace。

## 证据

- [`docs/runbooks/real-agent-smoke.md`](./real-agent-smoke.md)
- [`src/server/validation-cleanup.ts`](../../src/server/validation-cleanup.ts)
- [`src/server/validation-cleanup-cli.ts`](../../src/server/validation-cleanup-cli.ts)
