# AgentHub V9 WP4 First POC Review

## Review header

| Field | Value |
|---|---|
| Review ID | WP4-POC-001 |
| Work Package | WP4 - Usage Metering, Budget Control, Cost Attribution, and Dispute-ready Lineage |
| Scope | Deterministic usage binding, org / role isolation, budget rejection, cost attribution evidence, lineage chain, read-only UI / API surface |
| OpenSpec Change | `add-federated-usage-metering-cost-attribution` |
| Branch | `feature/v9-wp4-usage-metering-cost-attribution` |
| Branch Head | working tree |
| First Slice | PASS |
| First POC | PASS |
| WP4 Implementation | IN PROGRESS |
| WP5 | NOT AUTHORIZED |

## Verified scenario

The first POC proves the governed cost boundary projection is still read-only, but now it carries the remaining control-plane gates that WP4 needs before any later follow-up:

- deterministic binding from WP3 execution records to usage events;
- caller, provider, partner, capability, and version ownership checks;
- budget acceptance and over-budget rejection paths;
- cost attribution evidence and calculation traceability;
- dispute-ready lineage chain references;
- dual feature-flag gating plus controlled API rejection;
- org isolation and RBAC scope rejection;
- detail-path coverage through the canonical UI and API surfaces.

### Implemented surfaces

- `src/server/v9/cost/cost-boundary-service.ts`
- `src/server/v9/cost/cost-boundary-gate.ts`
- `src/app/v9/cost/page.tsx`
- `src/app/v9/usage/page.tsx`
- `src/app/api/v9/cost/route.ts`
- `src/app/api/v9/cost/usage/route.ts`
- `src/app/api/v9/cost/usage/[id]/route.ts`
- `src/app/api/v9/cost/budgets/route.ts`
- `src/app/api/v9/cost/attribution/[id]/route.ts`
- `src/app/api/v9/cost/lineage/[id]/route.ts`
- `src/app/api/v9/usage/route.ts`
- `src/app/api/v9/usage/[id]/route.ts`
- `e2e/v9-cost-boundary-poc.spec.ts`

### Verified behavior

- WP3 execution records deterministically bind into usage events.
- Caller, provider, partner, and capability ownership are validated before the projection is rendered.
- Budget checks reject over-budget projections and surface the reject reason.
- Cost attribution exposes calculation rule and evidence references.
- Lineage exposes the usage, execution, budget, attribution, artifact, and evidence chain.
- Dual feature-flag rejection blocks the route when commercialization or the V9 cost boundary gate is off.
- Conflicting org / role scope inputs are rejected with a controlled 403.
- The Playwright main path and exception path both pass against the live route surface.
- Targeted Vitest, typecheck, and build pass after the first POC slice.

## Validation evidence

- `corepack pnpm vitest run src/server/v9/cost/cost-boundary-service.test.ts src/app/api/v9/cost/route.test.ts src/app/v9/cost/page.test.ts`
- `corepack pnpm typecheck`
- `corepack pnpm build`
- `corepack pnpm exec playwright test e2e/v9-cost-boundary-poc.spec.ts --project=chromium`

## Remaining boundary

This first POC still does not implement:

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
| First POC Closeout | COMPLETE |
| Current Working State | WP4 implementation continues under the authorized branch |
| Next Gate | WP4 follow-up evidence or any later authorized WP4 gate |
