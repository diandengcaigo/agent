# Server Status Semantics Re-scan

## Scope

This note records the second-pass scan of `src/server/*summary.ts` and `src/server/*gate.ts` on 2026-07-02. The goal was to separate:

- real regressions in status meaning
- expected future-boundary placeholders
- UI-facing wording that could mislead operators

## Confirmed Fixes

- `src/server/paac-compose-gate.ts` now skips Docker probes by default and the PAAC UI explicitly labels skipped probes as skipped, not blocked.
- `src/server/validation-cleanup.ts` now avoids unnecessary DB bootstrap on existing databases and always closes the SQLite handle on bootstrap failure.
- `src/server/keycloak-ory-polis-summary.ts` no longer uses a redundant `warn ? warn : warn` branch.
- `src/server/task-event-service.ts` now allows `failed -> handed_off` so a pending handoff can still resolve when the source task already failed before approval; this matches the live approval card flow that surfaced as a 500 on `PendingHandoffCard`.

## Status Semantics Inventory

| Module | Field / Signal | Classification | Reason |
|---|---|---|---|
| `src/server/agent-runtime-port-summary.ts` | `adapterExpansionReady: false` | future boundary | Adapter expansion is explicitly tracked as later work, not a current runtime completion flag. |
| `src/server/apisix-svix-summary.ts` | `gatewayPlanReady: false` | future boundary | The gateway remains a plan boundary, not a shipped runtime path. |
| `src/server/cloudnativepg-valkey-summary.ts` | `clusterReadinessReady: false` | future boundary | The repo intentionally stays SQLite-first while cluster HA remains a future plan. |
| `src/server/gitops-rollouts-summary.ts` | `gitOpsPlanReady: false` | future boundary | Rollouts are documented as a later deployment path, not current runtime state. |
| `src/server/keycloak-ory-polis-summary.ts` | `migrationReady: false` | future boundary | External IAM remains a migration plan; local auth is still the default path. |
| `src/server/openbao-eso-summary.ts` | `migrationReady: false` | future boundary | External secret management is still a future migration plan. |
| `src/server/openfga-opa-summary.ts` | `policyPlanReady: false` | future boundary | Policy engine integration remains future work. |
| `src/server/spire-summary.ts` | `workloadIdentityPlanReady: false` | future boundary | Workload identity is documented as a plan boundary, not a completed runtime path. |
| `src/server/supply-chain-summary.ts` | `provenanceReady: false` | future boundary | External attestation is intentionally not wired yet; the summary calls that out explicitly. |
| `src/server/helm-chart-gate.ts` | `deployPathReady: false` | future boundary | Helm deploy flow is still an operator/documentation boundary rather than a wired release path. |

## UI Meaning Check

The management surface now distinguishes:

- `skipped` probes from `blocked` probes for Docker / Helm / audit checks
- `missing` configuration from `future plan` boundaries
- real runtime readiness from documentation-only evidence

No new blocking mismatch was found in the scanned modules after the above fixes.

## Validation

- `pnpm exec tsc --noEmit`
- `pnpm exec vitest run src/server/validation-cleanup.test.ts src/server/paac-compose-gate.test.ts src/server/helm-chart-gate.test.ts src/server/supply-chain-provenance-slot.test.ts --testTimeout 10000`
