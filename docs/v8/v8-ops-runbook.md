# AgentHub V8 Ops Runbook

## Start

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
$env:AGENTHUB_DATA_DIR="E:\bitdance-agenthub\.agenthub-data"
pnpm dev
```

## Validation

- `pnpm lint`
- `pnpm typecheck`
- Browser checks for `/v8`, `/v8/docs`, and V8 discovery docs

## Rollback

1. Keep V8 flags disabled by default.
2. Hide or disable any V8 runtime surface that fails evidence checks.
3. Leave V7 maintenance untouched.
