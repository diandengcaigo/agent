# AgentHub V9 WP4 Beta Follow-up Review

## Review header

| Field | Value |
|---|---|
| Review ID | WP4-BETA-001 |
| Work Package | WP4 - Usage Metering, Budget Control, Cost Attribution, and Dispute-ready Lineage |
| Scope | Production-grade exceptions, org / RBAC guardrails, dispute state, measurement consistency, audit lineage, and full validation follow-up |
| OpenSpec Change | `add-federated-usage-metering-cost-attribution` |
| Branch | `feature/v9-wp4-usage-metering-cost-attribution` |
| Branch Head | working tree |
| Beta Follow-up | PASS |
| WP4 Implementation | IN PROGRESS |
| WP4 First Slice | PASS |
| WP4 First POC | PASS |
| WP5 | NOT AUTHORIZED |

## Verified follow-up

The beta follow-up extends the WP4 read-only cost boundary without changing the runtime model. It adds production-grade error containment, makes measurement consistency and dispute state explicit, and keeps the lineage chain reviewable through usage, budget, attribution, audit, artifact, and evidence references.

### Implemented surfaces

- `src/server/v9/cost/cost-boundary-service.ts`
- `src/server/v9/cost/cost-boundary-service.test.ts`
- `src/app/v9/cost/page.tsx`
- `src/app/v9/cost/page.test.ts`
- `src/app/api/v9/cost/_shared.ts`
- `src/app/api/v9/cost/route.ts`
- `src/app/api/v9/cost/route.test.ts`
- `src/app/api/v9/cost/usage/route.ts`
- `src/app/api/v9/cost/usage/[id]/route.ts`
- `src/app/api/v9/cost/budgets/route.ts`
- `src/app/api/v9/cost/attribution/[id]/route.ts`
- `src/app/api/v9/cost/lineage/[id]/route.ts`
- `e2e/v9-cost-boundary-poc.spec.ts`

### Verified behavior

- Route-level failure handling returns controlled JSON errors instead of exposing uncaught exceptions.
- The page renders a contained failure state when the snapshot load fails.
- Usage events expose measurement consistency and review-required states.
- Budget decisions expose measurement consistency and review-required states.
- Cost attribution exposes measurement consistency and review-required states.
- Lineage exposes traceable versus review-required dispute state and carries audit refs.
- The lineage chain reuses usage, execution, budget, attribution, audit, artifact, and evidence refs.
- The Playwright main path verifies the consistent traceable path.
- The Playwright exception path verifies over-budget rejection and controlled org-scope rejection.
- Targeted Vitest, typecheck, production build, and Playwright coverage pass after the beta follow-up slice.

## Validation evidence

- `corepack pnpm vitest run src/server/v9/cost/cost-boundary-service.test.ts src/app/api/v9/cost/route.test.ts src/app/v9/cost/page.test.ts`
- `corepack pnpm typecheck`
- `corepack pnpm build`
- `corepack pnpm exec playwright test e2e/v9-cost-boundary-poc.spec.ts --project=chromium`

## Remaining boundary

This follow-up still does not implement:

- settlement;
- reputation;
- real payment processing;
- invoice or tax systems;
- automatic funds transfer;
- a new metering runtime;
- a new cost runtime;
- WP5 functionality.

## Closeout status

| Field | Value |
|---|---|
| Beta Follow-up Closeout | COMPLETE |
| Current Working State | WP4 implementation continues under the authorized branch |
| Next Gate | WP4 closeout evidence or any later authorized WP4 gate |
