# AgentHub Cross-Version Control-Plane Findings

## Status

| Field | Value |
|---|---|
| Runtime blocker | NONE |
| Typecheck | PASS |
| Test suite | PASS |
| Serial Vitest | PASS |
| F-01 Control-plane audit coverage | RESOLVED |
| F-02 Commercial budget/cost persistence | RESOLVED |
| F-03 Policy shadow implementation | RESOLVED |
| F-04 Plugin shadow API | RESOLVED |
| F-05 Collaboration review shadow API | RESOLVED |
| F-06 Collab service dead in-memory store | RESOLVED |
| F-07 Portal catalog/certification dead services | RESOLVED |
| F-08 Agent skill control-plane audit gap | RESOLVED |
| RC Observation | IN PROGRESS |
| GA | NOT STARTED |

## Scope

This document封存 the current project-level findings across v6, v8, and v9 control-plane surfaces. It is intentionally separate from code remediation so that each fix stream can land, validate, and close independently.

## F-01

| Field | Value |
|---|---|
| Finding ID | F-01 |
| Severity | Medium |
| Category | Auditability / Governance Contract Drift |
| Affected components | `/api/cron-jobs`, `/api/profiles`, `/api/notification-channels`, `/api/review-cycles`, `/api/project-memories` |
| Observed behavior | Successful state mutations do not produce persistent audit records. |
| Expected contract | Successful control-plane mutations are traceable in the durable audit log. |
| Impact | Weakens incident reconstruction, change attribution, and RC/GA governance evidence. |
| Remediation plan | Reuse the existing audit service/repository and record successful create/update/delete/enable/disable events with safe change summaries and correlation metadata. |
| Acceptance criteria | Successful mutations write durable audit rows; failed validation does not create false success events; sensitive fields are excluded; response semantics remain unchanged. |
| Status | RESOLVED |
| Fix commit | 68dcfb3 |
| Validation evidence | Persistent audit rows added for successful control-plane mutations; targeted tests passed. |

### Notes

- Audit payloads must avoid secrets, tokens, webhook secrets, and full config blobs.
- When possible, mutation and audit writes should commit or roll back together.
- Minimum metadata should include actor, action, resource, result, request/correlation ID, timestamp, and a redacted change summary.

## F-02

| Field | Value |
|---|---|
| Finding ID | F-02 |
| Severity | Medium |
| Category | Persistence / Commercial Evidence Integrity |
| Affected components | `/api/billing/budgets`, `/api/billing/costs`, commercialization service, commercialization page and projections |
| Observed behavior | Budget and cost data are backed by process-local state and can be lost on restart. |
| Expected contract | Commercial ledgers used as operational evidence must be durable and queryable from a single fact source. |
| Impact | Undermines budget control, cost attribution, replayability, and evidence credibility. |
| Remediation plan | Replace in-memory stores with a persistent repository, add schema/migrations/indexes, and keep API/service/page views on the same source of truth. |
| Acceptance criteria | Data survives restart; API/service/page projections converge; budget mutation and cost writes are audited; amounts and time ranges are unambiguous. |
| Status | RESOLVED |
| Fix commit | 21654f5 |
| Validation evidence | Persistent billing ledger tables added; targeted ledger and commercialization tests passed. |

### Notes

- This workstream should stay isolated from unrelated stability fixes.
- Cost records should remain immutable where appropriate; budgets may be mutable but must still be audited.

## F-03

| Field | Value |
|---|---|
| Finding ID | F-03 |
| Severity | Low |
| Category | Dead API / Policy Contract Drift |
| Affected components | `/api/policies`, `/v6/governance`, `PolicyEngine` |
| Observed behavior | `/api/policies` uses a process-local `Map`, while the visible governance page reads `PolicyEngine` directly and does not consume the route. |
| Expected contract | A policy change should either update a single durable policy source or the route should be removed if it is not a real contract. |
| Impact | Creates a shadow policy plane and makes successful API responses misleading. |
| Remediation plan | First confirm all callers and contracts. Then either delete the unused route or unify API, governance page, and runtime on a persistent policy service. |
| Acceptance criteria | No in-memory shadow source remains; API and governance view converge; policy changes persist across restart or the route is removed cleanly. |
| Status | RESOLVED |
| Fix commit | 21654f5 |
| Validation evidence | `/api/policies` removed; governance page continues to read `PolicyEngine` directly; repo search shows no remaining runtime callers. |

## F-04

| Field | Value |
|---|---|
| Finding ID | F-04 |
| Severity | Low |
| Category | Dead API / Plugin Contract Drift |
| Affected components | `/api/plugins`, plugin registry, rollback guide |
| Observed behavior | The plugin API route exposed an in-memory registry that was not consumed by runtime surfaces and had no internal callers. |
| Expected contract | Either a real durable plugin control plane exists or the route is removed when it is only a dead API surface. |
| Impact | Leaves an unused shadow API and stale documentation that can mislead operators about the actual plugin control plane. |
| Remediation plan | Remove the dead route, keep marketplace / sandbox surfaces on their existing in-process primitives, and update docs to stop advertising the removed API. |
| Acceptance criteria | No runtime `/api/plugins` route remains; repo search finds no live callers; documentation no longer points to the removed API. |
| Status | RESOLVED |
| Fix commit | 989ec92 |
| Validation evidence | `/api/plugins` removed; rollback guide now uses CLI-only discovery; no runtime callers remain. |

## F-05

| Field | Value |
|---|---|
| Finding ID | F-05 |
| Severity | Low |
| Category | Dead API / Review Contract Drift |
| Affected components | `/api/collaboration/reviews`, `/api/collaboration/reviews/[reviewId]/comments`, collaboration review docs |
| Observed behavior | The collaboration review routes stored all state in process-local `Map` objects and had no internal callers. |
| Expected contract | Either a real review control plane exists or the dead route is removed when it is only a shadow API surface. |
| Impact | Leaves a misleading review API that does not persist, does not integrate with the real reviewResult service, and can confuse operators about the active review contract. |
| Remediation plan | Remove the dead collaboration review route tree and keep the durable review flow on `review-result-service` and its API. |
| Acceptance criteria | No runtime `/api/collaboration/reviews` route remains; repo search finds no live callers; review flows continue through the durable review-result service. |
| Status | RESOLVED |
| Fix commit | f6f395e |
| Validation evidence | `/api/collaboration/reviews` removed; no repo callers were found; existing `review-result-service` routes remain the active review surface. |

## F-06

| Field | Value |
|---|---|
| Finding ID | F-06 |
| Severity | Low |
| Category | Dead Code / Unused In-Memory Collaboration Store |
| Affected components | `src/server/collaboration/collab-service.ts` |
| Observed behavior | The collaboration service kept review runs and comments only in process-local `Map` objects and had no repo callers. |
| Expected contract | Unused in-memory collaboration state should not remain in the codebase once no runtime surface depends on it. |
| Impact | Leaves dead code that can mislead maintainers into thinking an active collaboration subsystem still exists. |
| Remediation plan | Remove the unused service and keep the durable review flow on the actual review service and API surfaces. |
| Acceptance criteria | No imports or runtime callers remain; repo search no longer finds `collab-service`; durable review paths stay intact. |
| Status | RESOLVED |
| Fix commit | df85fe1 |
| Validation evidence | File removed; repo search found no callers before deletion; review-cycle and review-result services remain the active review surfaces. |

## F-07

| Field | Value |
|---|---|
| Finding ID | F-07 |
| Severity | Low |
| Category | Dead Code / Unused Portal Services |
| Affected components | `src/server/portal/catalog-service.ts`, `src/server/portal/certification-service.ts`, `src/server/portal/index.ts` |
| Observed behavior | The portal catalog and certification services were in-memory only and had no repo callers beyond their barrel exports. |
| Expected contract | Unused portal services should not remain in the codebase once no runtime or documentation surface depends on them. |
| Impact | Leaves misleading dead code that implies a plugin portal capability exists when the repo does not use it. |
| Remediation plan | Remove the unused portal services and barrel export, leaving only concrete portal surfaces if they are later implemented. |
| Acceptance criteria | No imports or runtime callers remain; repo search no longer finds the portal service symbols. |
| Status | RESOLVED |
| Fix commit | TBD |
| Validation evidence | Portal service files removed; repo search found no callers before deletion. |

## F-08

| Field | Value |
|---|---|
| Finding ID | F-08 |
| Severity | Medium |
| Category | Auditability / Control-Plane Transaction Drift |
| Affected components | `/api/agent-skills`, `/api/agent-skills/import`, `src/server/skill-service.ts` |
| Observed behavior | Skill create, update, delete, and bundle import flows mutated durable state without persistent control-plane audit rows, and bundle import could partially commit before a later failure. |
| Expected contract | Successful skill control-plane mutations should be durably audited, and bundle import should not leave a partial state when a later step fails. |
| Impact | Weakens traceability for skill governance and can leave inconsistent skill bundles in the database after a mid-import failure. |
| Remediation plan | Run skill mutations through a shared transaction boundary, record sanitized audit metadata for create/update/delete, and keep bundle import atomic. |
| Acceptance criteria | Skill create/update/delete/import emit durable audit rows; sensitive content is not written to audit payloads; bundle import rolls back on failure; HTTP semantics remain stable. |
| Status | RESOLVED |
| Fix commit | TBD |
| Validation evidence | `pnpm typecheck`; `pnpm test -- --runInBand src/server/skill-service.test.ts src/server/skill-service.rollback.test.ts src/app/api/agent-skills/route.test.ts src/app/api/agent-skills/import/route.test.ts` |

## Project-level assessment

| Item | Status |
|---|---|
| Runtime blocker | NONE |
| Typecheck | PASS |
| Test suite | PASS |
| Serial Vitest | PASS |
| Control-plane audit coverage | COMPLETE |
| Commercial persistence | COMPLETE |
| Policy convergence | COMPLETE |
| Plugin API convergence | COMPLETE |
| Collaboration review API convergence | COMPLETE |
| Collaboration service dead-code cleanup | COMPLETE |
| Portal service dead-code cleanup | COMPLETE |
| Agent skill audit coverage | COMPLETE |
| RC Observation | IN PROGRESS |
| GA | NOT STARTED |

## Execution order

1. F-01 control-plane audit coverage.
2. F-02 commercial budget/cost persistence.
3. F-03 policy shadow implementation.
4. F-04 plugin shadow API.
5. F-05 collaboration review shadow API.
6. F-06 collaboration service dead-code cleanup.
7. F-07 portal service dead-code cleanup.
8. F-08 agent skill control-plane audit gap.

## Submission boundary

This document is evidence-only. Code fixes, tests, and governance closeout records should be committed in separate follow-up changes.
