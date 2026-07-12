# AgentHub V6 Ops Runbook

## Purpose

Operational checklist for V6 GA surfaces.

## Start

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
$env:AGENTHUB_DATA_DIR="E:\bitdance-agenthub\.agenthub-data"
pnpm dev
```

## Health check

```powershell
Invoke-WebRequest -UseBasicParsing http://localhost:3000/api/platform -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://localhost:3000/v6 -TimeoutSec 5
```

## Validation

- `pnpm lint`
- `pnpm typecheck`
- `pnpm exec playwright test e2e/artifacts.spec.ts e2e/golden-path.spec.ts --project=chromium`

## Rollback

1. Disable V6 flags.
2. Confirm `/v6` still renders the off-state control center.
3. Re-run the validation commands.

## Cleanup

- Keep temporary validation data in `.agenthub-data` only.
- Remove smoke data only after reviewing the dry run output from the cleanup command.
