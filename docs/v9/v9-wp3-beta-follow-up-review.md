# AgentHub V9 WP3 Beta Follow-up Review

## Review header

| Field | Value |
|---|---|
| Review ID | WP3-BETA-001 |
| Work Package | WP3 - Federated Execution and Evidence Exchange |
| Scope | Recovery / replay, revocation, timeout, evidence anomaly, artifact acceptance, and organization isolation follow-up |
| OpenSpec Change | `add-federated-execution-evidence-exchange` |
| Branch | `feature/v9-wp3-execution-evidence` |
| Beta Follow-up | PASS |
| WP3 Implementation | IN PROGRESS |
| WP4 | NOT AUTHORIZED |

## Verified follow-up

The beta follow-up extends the governed execution surface beyond the first POC
without adding a new runtime. It adds recovery and replay projection support,
surfaces the credential boundary and execution window, exposes replay and
anomaly markers in evidence, and keeps revocation and timeout handling inside
the existing approval and dispatch boundary.

### Implemented surfaces

- `src/server/v9/federated-execution/federated-execution-service.ts`
- `src/server/v9/federated-execution/federated-execution-service.test.ts`
- `src/app/v9/executions/page.tsx`
- `src/app/v9/executions/page.test.ts`
- `src/app/api/v9/executions/[id]/recovery/route.ts`
- `src/app/api/v9/federated-execution/[id]/recovery/route.ts`
- `src/app/api/v9/executions/route.test.ts`
- `src/app/api/v9/executions/detail-routes.test.ts`
- `e2e/v9-federated-execution.spec.ts`

### Verified behavior

- Recovery history is projected on the execution surface and the recovery tab
  remains org-scoped.
- Recovery checkpoints and decisions are surfaced together with replay
  reference data.
- Execution details now expose credential boundary, input classification,
  execution window, partner status, capability status, and replay reference.
- Evidence details now expose replay reference and anomaly status.
- Recovery projection reuses the existing project recovery service and does
  not introduce a new runtime.
- Invocation rejection remains enforced for expired windows and revoked or
  suspended partner or capability states.
- Playwright coverage exercises the recovery checkpoint path and the
  federated execution main path under the existing gate matrix.
- Typecheck, production build, and targeted Vitest coverage pass after the
  beta follow-up slice.

## Validation evidence

- `corepack pnpm vitest run src/app/v9/executions/page.test.ts src/server/v9/federated-execution/federated-execution-service.test.ts src/app/api/v9/executions/route.test.ts src/app/api/v9/executions/detail-routes.test.ts src/app/api/projects/[id]/recovery/route.test.ts`
- `corepack pnpm typecheck`
- `corepack pnpm build`
- `corepack pnpm playwright test e2e/v9-federated-execution.spec.ts --project=chromium`

## Remaining boundary

This follow-up still does not implement:

- WP4 metering, budget, or cost attribution;
- settlement drafting;
- any new Task, Approval, Artifact, or Recovery runtime;
- unrestricted autonomous cross-organization execution.

## Closeout status

| Field | Value |
|---|---|
| Beta Follow-up Closeout | COMPLETE |
| Current Working State | Implementation continues toward WP3 validation and closeout |
| Next Gate | WP3 validation, then closeout and merge to `develop/v9` |

