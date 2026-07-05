# PAAC Provider Smoke Runbook

更新时间：2026-06-28

## 目的

记录 provider smoke 的准备、校验和 gated 运行方式，方便在有凭据时复核 provider 证据。

## 准备

```powershell
pnpm validation:provider-smoke:check
```

如果命令提示 `Provider: not configured`，这表示环境门禁还没配好，不是代码故障。

## 有凭据时运行

```powershell
$env:AGENTHUB_REAL_SMOKE_PROVIDER = "openai-compatible"
$env:AGENTHUB_REAL_SMOKE_MODEL = "your-model-id"
$env:AGENTHUB_REAL_SMOKE_API_KEY = "your-provider-key"
$env:AGENTHUB_REAL_SMOKE_BASE_URL = "https://example.com/v1"
pnpm exec playwright test e2e/native-real-provider-smoke.spec.ts --project=chromium
```

## 预期结果

- readiness 命令列出缺失环境变量。
- 有凭据时，gated smoke 通过并在 acceptance evidence 中留下记录。
- Codex 和 Claude Code lane 仍然作为显式 follow-up lanes 单独保留。

## 证据

- [`docs/runbooks/real-agent-smoke.md`](./real-agent-smoke.md)
- [`docs/validation/native-multi-agent-v1-acceptance.md`](../validation/native-multi-agent-v1-acceptance.md)
- [`docs/validation/native-multi-agent-v1-release-summary.md`](../validation/native-multi-agent-v1-release-summary.md)
