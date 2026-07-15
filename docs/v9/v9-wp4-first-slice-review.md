# AgentHub V9 WP4 First Slice Review

## Review header

| Field | Value |
|---|---|
| Review ID | WP4-FS-001 |
| Work Package | WP4 — Usage Metering, Budget Control, Cost Attribution, and Dispute-ready Lineage |
| Scope | Read-only cost boundary projection and lineage surface |
| OpenSpec Change | `add-federated-usage-metering-cost-attribution` |
| Branch | `feature/v9-wp4-usage-metering-cost-attribution` |
| Branch Head | working tree |
| First Slice | PASS |
| WP4 Implementation | IN PROGRESS |
| WP4 First POC | PASS |
| WP5 | NOT AUTHORIZED |

## Verified slice

The first implementation slice establishes the canonical `/v9/cost`
projection, the `/v9/usage` compatibility alias, and the associated read-only
API projection family.

It reuses the existing V8 commercialization budgets and cost records, the
V8 cost ledger, the audit / evidence lineage, the org-scoped workspace
project selection, and the WP3 execution records.

### Implemented surfaces

- `src/server/v9/cost/cost-boundary-gate.ts`
- `src/server/v9/cost/cost-boundary-service.ts`
- `src/app/v9/cost/page.tsx`
- `src/app/v9/usage/page.tsx`
- `src/app/api/v9/cost/route.ts`
- `src/app/api/v9/cost/usage/route.ts`
- `src/app/api/v9/cost/usage/[id]/route.ts`
- `src/app/api/v9/cost/budgets/route.ts`
- `src/app/api/v9/cost/attribution/[id]/route.ts`
- `src/app/api/v9/cost/lineage/[id]/route.ts`
- `/api/v9/usage` compatibility alias
- `/api/v9/usage/[id]` compatibility alias

### Validation evidence

- Targeted Vitest coverage passed.
- `corepack pnpm typecheck` passed.
- `corepack pnpm build` passed.

## Remaining boundary

This slice does not implement:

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
| First Slice Closeout | COMPLETE |
| Current Working State | WP4 First POC complete |
| Next Gate | WP4 follow-up review and any later authorized WP4 gates |
