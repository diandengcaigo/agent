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
- `corepack pnpm exec vitest run src/app/api/v7/runtime-routes.test.ts`
- Live browser checks for `/v7`, `/v7/docs`, and `/v7/capabilities/*`
- Rollback rehearsal evidence at [`docs/v7/v7-upgrade-rollback-rehearsal.md`](./v7-upgrade-rollback-rehearsal.md)

## Rollback

1. Disable the `FEATURE_V7_*` environment variables.
2. Recheck the control center and capability pages.
3. Keep the release record final once the runbook evidence is sealed.
