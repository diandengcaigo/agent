# AgentHub V9 WP6 Scope Intake Record

## Scope intake status

| Field | Value |
|---|---|
| WP | WP6 — Customer Validation and Network Operations |
| Scope Intake | COMPLETE |
| Reuse Audit | PASS |
| Scope Freeze | COMPLETE |
| OpenSpec Change | `add-customer-validation-network-operations` |
| OpenSpec Status | CREATED |
| OpenSpec Validation | NOT STARTED |
| Implementation Readiness | NOT STARTED |
| Target Stage | CUSTOMER VALIDATION |
| Implementation | NOT STARTED |
| Feature Branch | NOT CREATED |
| develop/v9 | UPDATED AND PUSHED |
| Branch Head | `ff175ea2` |
| Scope Intake Baseline Snapshot | `ff175ea2` |

## Scope statement

WP6 defines the governed customer validation and network operations lane for
V9.

It turns the frozen WP1-WP5 evidence chain into independently reviewable
customer validation records, partner validation evidence, and operator-facing
network operations summaries.

It reuses WP1 partner and capability surfaces, WP2 supply chain evidence, WP3
execution and evidence exchange, WP4 usage metering and cost attribution, WP5
settlement and reputation projections, Audit / Evidence, organization
identity, RBAC, RLS, and the validation ledger as the source of truth.

It does not create a new runtime, a marketplace, a payment path, or a broad
feature expansion lane.

## Existing capability inventory

- WP1 partner and capability directory projections.
- WP2 supply-chain and provenance evidence.
- WP3 execution and evidence exchange records.
- WP4 usage, budget, and cost attribution lineage.
- WP5 settlement, reputation, renewal, and lifecycle feedback projections.
- Audit / Evidence lineage, source references, and dispute traces.
- Organization identity, RBAC, and RLS for isolation and visibility.
- Validation and implementation ledgers for phase history and closure evidence.

## Existing dependency inventory

- Existing customer / partner review surfaces.
- Existing release validation and Playwright harnesses.
- Existing API auth, error handling, and audit conventions.
- Existing SQLite / `better-sqlite3` baseline.
- Existing docs / ledger workflow for governance tracking.

## GitHub / npm candidate assessment

The following mature open-source candidates are acceptable only as
supplements when the existing AgentHub capability is insufficient:

- `TanStack Table` for validation review tables when current UI components are
  insufficient.
- `Zod` for shared runtime validation and static inference if repository schema
  helpers are insufficient.
- SQLite FTS5 for local filtering / search if the built-in SQLite baseline is
  sufficient and no separate search service is justified.
- `OpenFGA` only if existing RBAC / RLS cannot represent the validation
  visibility rules.

## Reuse decision matrix

| Requirement | Existing AgentHub Capability | Candidate Open-source Project | Selected Approach | Why Reuse Is Sufficient | Required Adapter | License | Maintenance Activity | Security Risk | ABI / Electron Compatibility | Rejected Custom Implementation |
|---|---|---|---|---|---|---|---|---|---|---|
| Customer validation evidence | Validation ledger, RFC scenario records, WP1-WP5 evidence | None | Reuse validation ledger and frozen evidence chain first | The current repo already records the evidence needed to validate partner and customer scenarios | Validation evidence projection | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New validation runtime |
| Network operations review surface | Existing management / audit / release review surfaces | None | Reuse existing surfaces first | The current repo already exposes operator-facing review and audit paths | Small summary / review adapter | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New network operations runtime |
| Scenario replay and evidence packaging | Existing Playwright harness and release records | None | Reuse existing harnesses first | The repo already exercises end-to-end paths and captures failure evidence | Validation harness wiring | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New scenario engine |
| Org isolation and visibility | Organization identity, RBAC, RLS | OpenFGA only if required | Reuse existing RBAC / RLS first | Existing tenancy and policy boundaries already gate visibility | Visibility query adapter | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New authorization plane |
| Table, filter, and sort UI | Existing table / list components | TanStack Table | Reuse existing components first; assess TanStack Table only if needed | Existing table surface should cover the baseline | Small table adapter if required | MIT | Active upstream | Low | Compatible with React / Electron | Hand-written full data grid |
| Runtime validation | Existing schema helpers | Zod | Reuse existing schema helpers first; assess Zod only if needed | Existing contract helpers should cover simple payload validation | Shared validator adapter | MIT | Active upstream | Low | Compatible with Node / Electron | Per-endpoint handwritten validators |

## Build vs Reuse decision

- Default to existing validation, audit, and release evidence whenever they
  already hold the source of truth.
- Add a dependency only when the current repository cannot express the
  requirement with a small adapter.
- Prefer mature open source with active maintenance and compatible licensing
  before writing custom infrastructure.
- Write only the minimum validation, review, and operator-view glue required
  for the WP6 boundary.

## License and supply-chain review

Any new dependency considered for WP6 must record:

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

- A new validation runtime.
- A new network operations runtime.
- A customer-success marketplace.
- A payment gateway at WP6 start.
- A bank integration.
- An invoice engine.
- A tax calculation engine.
- Automatic financial transfer.
- A new identity system.
- A new RBAC / RLS system.
- A separate evidence platform.

## Minimal custom code boundary

WP6 may custom-build only:

- customer validation evidence projection;
- network operations summary projection;
- partner / customer scenario review model;
- validation ledger join and presentation model;
- limited UI composition;
- targeted business-rule tests.

WP6 must not custom-build:

- a generic validation engine;
- a generic network operations engine;
- a customer-success platform;
- a payment system;
- bank or card rails;
- an invoice system;
- a tax system;
- automatic financial mutation;
- a new identity system;
- a new RBAC / RLS system;
- a new audit platform;
- a new feature-flag service.

## In scope

- Customer validation evidence projection.
- Partner / customer scenario validation.
- Network operations review and summary surfaces.
- Validation ledger and release record joins.
- Org isolation and visibility.
- Read-only review surfaces and permission enforcement for the validation lane.

## Out of scope

- Real payment gateway.
- Bank integration.
- Invoice or tax system.
- Automatic fund transfer.
- Open marketplace behavior.
- New Task Runtime.
- New Approval Runtime.
- New Artifact Runtime.
- New validation runtime.
- New network operations runtime.

## OpenSpec classification

The WP6 intake OpenSpec would be classified as:

- scope-only;
- org-scoped;
- review-gated;
- validation-ledger-driven;
- no-new-runtime;
- no-payment;
- no-bank-rails;
- no-invoice-tax.

## Validation summary

- The WP6 scope statement is aligned with the RFC customer validation lane.
- In-scope and out-of-scope boundaries do not drift toward real payment,
  banking, invoice, tax, marketplace, or new runtime creation.
- Existing V9 evidence sources and validation records are identified and
  mapped as the source of truth.
- Reuse-first policy is documented in the scope record.
- The WP6 scope freeze has been recorded in a separate governance document.

## Closure evidence

This record is closed when the following exist:

- the WP6 scope intake record and reuse decision matrix;
- the WP6 in-scope / out-of-scope freeze;
- the WP6 OpenSpec proposal, design, tasks, and spec;
- the WP6 validation record;
- the WP6 implementation readiness review;
- the WP6 activation gate record;
- the WP6 feature branch, once implementation authorization is granted.
