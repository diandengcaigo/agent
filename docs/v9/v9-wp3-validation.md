# AgentHub V9 WP3 Validation

## Validation header

| Field | Value |
|---|---|
| Validation ID | WP3-VAL-001 |
| Work Package | WP3 - Federated Execution and Evidence Exchange |
| Scope | Beta follow-up recovery / replay, revocation / timeout rejection, artifact acceptance, and org isolation validation |
| OpenSpec Change | `add-federated-execution-evidence-exchange` |
| Branch | `feature/v9-wp3-execution-evidence` |
| Validation Result | PASS |
| WP3 Implementation | IN PROGRESS |
| WP4 | NOT AUTHORIZED |

## Validation summary

WP3 validation confirms that the recovery follow-up stays inside the
approved control-plane boundary and reuses the existing runtime, approval,
artifact, recovery, and audit surfaces.

### Validated behaviors

- Recovery checkpoints and recovery decisions are projected for the selected
  execution.
- Replay reference, anomaly status, credential boundary, and execution
  window remain visible to the customer-facing projection.
- Artifact return now includes acceptance status and acceptance time in the
  projection.
- Revoked, suspended, and expired execution attempts remain blocked.
- Organization-scoped recovery visibility remains enforced.
- The beta follow-up does not introduce a new Task, Approval, Artifact, or
  Recovery runtime.

## Validation evidence

- `corepack pnpm vitest run src/app/v9/executions/page.test.ts src/server/v9/federated-execution/federated-execution-service.test.ts src/app/api/v9/executions/route.test.ts src/app/api/v9/executions/detail-routes.test.ts src/app/api/projects/[id]/recovery/route.test.ts`
- `corepack pnpm typecheck`
- `corepack pnpm build`
- `corepack pnpm playwright test e2e/v9-federated-execution.spec.ts --project=chromium`

## Validation decision

| Field | Value |
|---|---|
| WP3 Validation | PASS |
| Next Gate | WP3 closeout and merge into `develop/v9` |

