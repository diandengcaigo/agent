# AgentHub V9 WP5 Scope Intake Record

## Scope intake status

| Field | Value |
|---|---|
| WP | WP5 — Partner Settlement, Reputation, Renewal, and Lifecycle Feedback |
| Scope Intake | COMPLETE |
| OpenSpec Change | `add-partner-settlement-reputation-renewal` |
| OpenSpec Status | CREATED |
| OpenSpec Validation | PASS |
| Implementation Readiness | APPROVED |
| Target Stage | FIRST POC |
| Implementation | NOT STARTED |
| Feature Branch | NOT CREATED |
| develop/v9 | UPDATED AND PUSHED |
| Branch Head | `5de17529` |
| Scope Intake Baseline Snapshot | `e62fa54b` |

## Scope statement

WP5 defines the governed commercial close-loop for V9.

It turns verified usage, cost attribution, settlement drafts, disputes, and
partner lifecycle feedback into reviewable commercial evidence.

It reuses WP4 usage metering, WP4 cost attribution, V8 Commercialization,
Audit / Evidence, organization identity, RBAC, and RLS as the authority
sources for commercial state.

It does not create a real payment path, bank integration, invoice / tax
engine, automatic funds transfer system, or a new runtime.

## Existing capability inventory

- WP4 usage metering projection: verified usage records and deterministic cost
  attribution inputs.
- WP4 cost attribution projection: budget, cost, and dispute-ready lineage
  evidence.
- V8 Commercialization: existing settlement, cost, and budget evidence
  surfaces.
- Audit / Evidence: lineage, source references, and dispute traceability.
- Organization identity: org ownership, tenancy, and commercial scope
  boundaries.
- RBAC / RLS: org-safe visibility and filtered access controls.
- Partner lifecycle evidence: partner trust, revocation, and renewal context
  from the existing V8 / V9 partner-facing records.

## Existing dependency inventory

- Existing commercial and evidence presentation surfaces.
- Existing settlement and budget data access paths.
- Existing API auth, error handling, and audit conventions.
- Existing SQLite / `better-sqlite3` data baseline.
- Existing test harnesses for unit, integration, and Playwright coverage.

## GitHub / npm candidate assessment

The following mature open-source candidates are acceptable only as supplements
when the existing AgentHub capability is insufficient:

- `TanStack Table` for settlement and reputation review tables when current UI
  components are insufficient.
- `Zod` for shared runtime validation and static inference if repository schema
  helpers are insufficient.
- SQLite FTS5 for local search / filtering if the built-in SQLite baseline is
  sufficient and no separate search service is justified.
- `OpenFGA` only if existing RBAC / RLS cannot represent the settlement and
  reputation visibility rules.

## Reuse decision matrix

| Requirement | Existing AgentHub Capability | Candidate Open-source Project | Selected Approach | Why Reuse Is Sufficient | Required Adapter | License | Maintenance Activity | Security Risk | ABI / Electron Compatibility | Rejected Custom Implementation |
|---|---|---|---|---|---|---|---|---|---|---|
| Settlement draft projection | WP4 usage / cost evidence plus V8 Commercialization | None | Reuse WP4 and V8 commercial records first | Verified usage, cost, and budgets already exist as the commercial source of truth | Settlement draft projection mapping | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New settlement runtime |
| Reputation / renewal projection | Partner lifecycle evidence plus commercial records | None | Reuse partner and commercial evidence first | Existing partner trust and evidence already support lifecycle feedback | Reputation / renewal projection mapping | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New reputation runtime |
| Dispute-ready commercial lineage | Audit / Evidence and WP4 lineage | None | Reuse audit lineage and WP4 evidence first | Existing lineage already ties usage, cost, and evidence together | Lineage join / presentation | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | Separate dispute platform |
| Org isolation and visibility | Organization identity, RBAC, RLS | OpenFGA only if required | Reuse existing RBAC / RLS first | Existing tenancy and policy boundaries already gate visibility | Visibility query adapter | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New authorization plane |
| Table, filter, and sort UI | Existing table / list components | TanStack Table | Reuse existing components first; assess TanStack Table only if needed | Existing table surface should cover the baseline | Small table adapter if required | MIT | Active upstream | Low | Compatible with React / Electron | Hand-written full data grid |
| Runtime validation | Existing schema helpers | Zod | Reuse existing schema helpers first; assess Zod only if needed | Existing contract helpers should cover simple payload validation | Shared validator adapter | MIT | Active upstream | Low | Compatible with Node / Electron | Per-endpoint handwritten validators |

## Build vs Reuse decision

- Default to existing commercial and evidence sources whenever they already
  hold the source of truth.
- Add a dependency only when the current repository cannot express the
  requirement with a small adapter.
- Prefer mature open source with active maintenance and compatible licensing
  before writing custom infrastructure.
- Write only the minimum projection, query, and UI glue required for the WP5
  commercial close-loop boundary.

## License and supply-chain review

Any new dependency considered for WP5 must record:

- license compatibility with the AgentHub repository;
- maintenance activity and upstream health;
- Node / Electron / build / Playwright compatibility;
- security review notes;
- the adapter boundary that keeps the dependency out of the source of truth.

## Dependency maintenance risk

- `TanStack Table`: low risk, mature, and widely used, but it must not become a
  custom grid replacement.
- `Zod`: low risk, mature, but avoid replacing existing validators where the
  repository already has a simpler contract path.
- SQLite FTS5: low risk because it stays inside the current SQLite baseline.
- `OpenFGA`: moderate risk because it adds an external authorization model and
  should only be introduced if RBAC / RLS cannot express the visibility rules.

## Rejected alternatives

- A new settlement runtime.
- A new reputation runtime.
- A new payment system.
- A bank integration at WP5 start.
- An invoice engine.
- A tax calculation engine.
- Automatic financial transfer.
- A new identity system.
- A new RBAC / RLS system.
- A separate dispute platform.

## Minimal custom code boundary

WP5 may custom-build only:

- settlement draft projection;
- reputation / renewal projection;
- partner lifecycle feedback model;
- dispute-ready commercial lineage model;
- limited UI composition;
- targeted business-rule tests.

WP5 must not custom-build:

- a generic settlement engine;
- a generic reputation engine;
- a generic payment system;
- bank or card rails;
- an invoice system;
- a tax system;
- automatic financial mutation;
- a new identity system;
- a new RBAC / RLS system;
- a new audit platform;
- a new feature-flag service.

## In scope

- Settlement draft projection.
- Reputation / renewal projection.
- Partner lifecycle feedback projection.
- Dispute and adjustment evidence projection.
- Usage, cost, budget, and commercial lineage joins.
- Org isolation and visibility.
- Read-write review surfaces and permission enforcement for the commercial
  close-loop.

## Out of scope

- Real payment gateway.
- Bank integration.
- Invoice or tax system.
- Automatic fund transfer.
- Open marketplace behavior.
- New Task Runtime.
- New Approval Runtime.
- New Artifact Runtime.
- New settlement runtime.
- New reputation runtime.

## OpenSpec classification

The WP5 intake OpenSpec would be classified as:

- scope-only;
- org-scoped;
- review-gated;
- no-new-runtime;
- no-payment;
- no-bank-rails;
- no-invoice-tax.

## Validation summary

- The WP5 scope statement is aligned with the RFC commercial close-loop.
- In-scope and out-of-scope boundaries do not drift toward real payment,
  banking, invoice, tax, or new runtime creation.
- Existing V8 authority sources and WP4 evidence sources are identified and
  mapped as the source of truth.
- Reuse-first policy is documented in the scope record.
- Dependency candidates, license review, and compatibility checks are
  recorded before OpenSpec creation.
- Reuse audit is complete and the WP5 scope freeze has been recorded in a
  separate governance document.

## Implementation readiness summary

- The WP5 scope intake is complete.
- The WP5 OpenSpec is created and validated.
- Implementation readiness is approved.
- No feature branch has been created.
- WP5 scope freeze is complete.
- The next permitted gate is the WP5 activation gate record, followed by
  feature branch creation only after explicit authorization.

## Closure evidence

This record is closed when the following exist:

- the WP5 scope intake record and reuse decision matrix;
- the WP5 in-scope / out-of-scope freeze;
- the WP5 OpenSpec proposal, design, tasks, and spec;
- the WP5 validation record;
- the WP5 implementation readiness review;
- the WP5 activation gate record;
- the WP5 feature branch, once implementation authorization is granted.
