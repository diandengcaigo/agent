# AgentHub V9 WP4 Validation

## Validation header

| Field | Value |
|---|---|
| Validation ID | WP4-VAL-001 |
| Work Package | WP4 - Usage Metering, Budget Control, Cost Attribution, and Dispute-ready Lineage |
| Scope | Final validation for deterministic execution-to-usage binding, attribution, budgets, lineage, isolation, RBAC, gate duplication, and failure-state behavior |
| OpenSpec Change | `add-federated-usage-metering-cost-attribution` |
| Branch | `feature/v9-wp4-usage-metering-cost-attribution` |
| Validation Result | PASS |
| WP4 Implementation | IN PROGRESS |
| WP4 Validation | PASS |
| WP4 Closeout | NOT STARTED |
| WP4 Merge | NOT STARTED |
| WP5 | NOT AUTHORIZED |

## Validated behaviors

WP4 final validation confirms the read-only cost boundary remains inside the
authorized scope and that the control-plane evidence chain is deterministic
and reviewable.

### Verified

- Execution to usage binding is deterministic.
- Caller, provider, and partner attribution is preserved.
- Budget decision and rejection behavior is deterministic and controlled.
- Cost attribution evidence is preserved.
- Measurement consistency is surfaced and review-required states remain controlled.
- Dispute state is explicit and lineage-aware.
- Audit lineage remains traceable through existing evidence sources.
- Organization isolation is enforced.
- RBAC remains enforced.
- The UI gate and API gate stay aligned.
- Failure states are controlled in both UI and API surfaces.

## Validation evidence

- `corepack pnpm sqlite:ensure:node`
- `corepack pnpm typecheck`
- `corepack pnpm lint`
- `corepack pnpm vitest run src/server/v9/cost/cost-boundary-service.test.ts src/app/api/v9/cost/route.test.ts src/app/v9/cost/page.test.ts`
- `corepack pnpm electron:rebuild`
- `corepack pnpm build`
- `corepack pnpm exec playwright test e2e/v9-cost-boundary-poc.spec.ts --project=chromium`
- `git diff --check`
- `git status`

## Explicit non-goals retained

- Settlement: NONE
- Reputation: NONE
- Payments: NONE
- Invoice / Tax: NONE
- New Runtime: NONE
- WP5 Scope Leakage: NONE

## Decision

WP4 Validation: PASS

