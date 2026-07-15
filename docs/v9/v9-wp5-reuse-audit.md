# AgentHub V9 WP5 Reuse Audit

## Audit status

| Field | Value |
|---|---|
| Work Package | WP5 — Partner Settlement, Reputation, Renewal, and Lifecycle Feedback |
| Audit Scope | Reuse analysis for settlement drafts, reputation / renewal, lifecycle feedback, and commercial lineage |
| Audit Result | PASS |
| Scope Intake | COMPLETE |
| OpenSpec Change | CREATED |
| OpenSpec Validation | PASS |
| Implementation Readiness | APPROVED |
| Feature Branch | NOT CREATED |
| Branch Head | `5de17529` |

## Reuse mandate

WP5 must reuse the following authority sources:

- WP4 Usage Metering
- WP4 Cost Attribution
- V8 Commercialization
- Audit / Evidence
- Organization / RBAC / RLS
- Partner / Federation Identity

These sources already provide the commercial inputs that WP5 needs to model
settlement drafts, reputation / renewal signals, and dispute-ready lifecycle
feedback.

## Reuse decision matrix

| Requirement | Existing AgentHub Capability | Candidate Open-source Project | Selected Approach | Why Reuse Is Sufficient | Required Adapter | License | Maintenance Activity | Security Risk | ABI / Electron Compatibility | Rejected Custom Implementation |
|---|---|---|---|---|---|---|---|---|---|---|
| Settlement draft data model | WP4 usage / cost evidence, V8 Commercialization, existing budget records | None | Reuse WP4 and V8 commercial records first | Verified usage, cost, and budgets already exist as the commercial source of truth | Settlement draft projection mapping | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New settlement runtime |
| Reputation data source | Partner lifecycle evidence, V8 Federation / Partner Onboarding, commercial evidence | None | Reuse partner and commercial evidence first | Existing partner trust and evidence already support lifecycle feedback | Reputation projection mapping | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New reputation runtime |
| Renewal signal source | Partner trust, revocation, evidence, and commercial history | None | Reuse existing partner lifecycle evidence first | Existing partner state already carries the signals needed for renewal review | Renewal signal projection | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New renewal system |
| Commercial lineage | Audit / Evidence, WP4 lineage, execution records | None | Reuse audit lineage and WP4 evidence first | Existing lineage already ties usage, cost, evidence, and execution records together | Lineage join / presentation | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | Separate dispute platform |
| Org isolation and visibility | Organization identity, RBAC, RLS | OpenFGA only if required | Reuse existing RBAC / RLS first | Existing tenancy and policy boundaries already gate visibility | Visibility query adapter | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New authorization plane |
| Table, filter, and sort UI | Existing table / list components | TanStack Table | Reuse existing components first; assess TanStack Table only if needed | Existing table surface should cover the baseline | Small table adapter if required | MIT | Active upstream | Low | Compatible with React / Electron | Hand-written full data grid |
| Runtime validation | Existing schema helpers | Zod | Reuse existing schema helpers first; assess Zod only if needed | Existing contract helpers should cover simple payload validation | Shared validator adapter | MIT | Active upstream | Low | Compatible with Node / Electron | Per-endpoint handwritten validators |

## Required reuse

WP5 shall treat the following as the source of truth:

- WP4 usage and cost evidence for settlement draft inputs
- V8 Commercialization for commercial record surfaces
- Audit / Evidence for dispute lineage
- Organization identity and RBAC / RLS for visibility and scope control
- Partner / Federation identity for partner lifecycle context

## Candidate evaluation

The following candidates are acceptable only if the repository surfaces prove
insufficient:

- TanStack Table for review-heavy commercial tables
- Zod for shared validation
- SQLite FTS5 for local filtering / search
- OpenFGA only if RBAC / RLS cannot express the visibility model

## Explicit prohibitions

WP5 must not introduce:

- a new settlement runtime
- a payment gateway
- bank interfaces
- invoice / tax systems
- automatic financial clearing
- a new organization ledger

## Audit conclusion

WP5 reuse analysis is complete.
The current repository already provides the source-of-truth surfaces needed to
freeze the WP5 boundary without inventing a new runtime.

## Next gate

The next permitted step is the WP5 activation gate record, followed by feature
branch creation only after explicit authorization.
