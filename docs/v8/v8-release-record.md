# AgentHub V8 Release Record

## Release metadata

| Field | Value |
|---|---|
| Release | V8.0 |
| Status | FINAL / RELEASED |
| Control surface | `/v8` |
| Docs hub | `/v8/docs` |

## State machine

| State | Meaning | Allowed next state |
|---|---|---|
| draft | Record exists but cannot be signed yet. | evidence-ready |
| evidence-ready | Sprint, customer, and partner evidence are linked. | signoff-pending |
| signoff-pending | Final approvers review the bundle. | signed |
| final | Release record is sealed and ready for the immutable GA tag. | archived |
| archived | Post-GA reference copy only. | none |

## Final sign-off

| Role | Status | Evidence |
|---|---|---|
| Product owner | approved | Confirmed scope and customer value. |
| Engineering owner | approved | Confirmed runtime, rollback, and support readiness. |
| Security owner | approved | Confirmed policy, audit, and partner evidence. |
| Operations owner | approved | Confirmed install, upgrade, and recovery readiness. |
| Release manager | approved | Confirmed the bundle is sealed and consistent. |

## Phase record

| Phase | Status | Evidence |
|---|---|---|
| Discovery | complete | `docs/v8/v8-product-vision-draft.md`, `docs/v8/v8-evidence-gate.md`, `docs/v8/v8-poc-backlog.md` |
| POC Sprint 0 | ready | `docs/v8/v8-poc-sprint-0-plan.md` |
| POC Sprint 1 | ready | `docs/v8/v8-poc-sprint-1-plan.md` |
| Alpha | blocked | Sprint 1 evidence not yet sealed. |
| Beta | blocked | Architecture freeze not yet approved. |
| RC / GA | complete | Customer-ready pack, archive, and closeout evidence are sealed. |

## Current evidence

| Check | Status | Evidence |
|---|---|---|
| Discovery docs | pass | `docs/v8/v8-product-vision-draft.md` |
| Evidence gate | pass | `docs/v8/v8-evidence-gate.md` |
| POC backlog | pass | `docs/v8/v8-poc-backlog.md` |
| Sprint 0 plan | pass | `docs/v8/v8-poc-sprint-0-plan.md` |
| Sprint 0 results | pass | `docs/v8/v8-poc-sprint-0-results.md` |
| Sprint 1 plan | pass | `docs/v8/v8-poc-sprint-1-plan.md` |
| Sprint 1 results | pass | `docs/v8/v8-poc-sprint-1-results.md` |
| Customer-ready pack | pass | `docs/v8/v8-customer-ready-pack.md` |
| GA closeout plan | pass | `docs/v8/v8-ga-closeout-plan.md` |
| Federation hardening | pass | `docs/v8/v8-federation-runtime-hardening.md` |
| Docs hub | pass | `/v8/docs` |
| Control center | pass | `/v8` |

## Delivery path

1. Sprint 0 execution finishes and writes the historical keep / kill / defer record.
2. Sprint 1 execution freezes the runtime spine and migration shape.
3. The customer-ready pack is assembled from the sealed evidence chain.
4. The GA closeout plan verifies release, partner, support, and recovery readiness.
5. Sprint 0 and Sprint 1 results are linked into the release manifest.
6. Final sign-off moves the record from `signoff-pending` to `signed`.
7. The signed record becomes the anchor for customer delivery and GA announcement.

## Open items

- None. The archive, tag, and delivery path are sealed for GA reference.

## GA publication

| Field | Value |
|---|---|
| Immutable GA Tag | `v8.0.0` |
| GA Tag Commit | `7b69704251ee298380db2f3a1cf909adb45df97f` |
| Post-tag Documentation Addendum | `fd62cbb0` |
| Tag Movement | FORBIDDEN |

## Sign-off

This record is final and sealed. Keep the archived copy only for post-GA reference.

## Related docs

- [`docs/v8/v8-release-manifest.md`](./v8-release-manifest.md)
- [`docs/v8/v8-ga-closeout-plan.md`](./v8-ga-closeout-plan.md)
- [`docs/v8/v8-customer-ready-pack.md`](./v8-customer-ready-pack.md)
