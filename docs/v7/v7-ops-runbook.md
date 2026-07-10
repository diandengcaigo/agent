# AgentHub V7 Ops Runbook

## Start

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
$env:AGENTHUB_DATA_DIR="E:\bitdance-agenthub\.agenthub-data"
pnpm dev
```

## Health checks

```powershell
Invoke-WebRequest -UseBasicParsing http://localhost:3000/api/platform -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://localhost:3000/v7 -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://localhost:3000/v7/docs -TimeoutSec 5
```

## Validation

- `pnpm lint`
- `pnpm typecheck`
- `pnpm exec playwright test e2e/artifacts.spec.ts e2e/golden-path.spec.ts --project=chromium`

## Rollback

1. Disable the `FEATURE_V7_*` environment variables.
2. Recheck the control center and capability pages.
3. Keep the release record in draft until the runbook evidence is sealed.
