# AgentHub V9 WP4 Scope Intake Record

## Scope intake status

| Field | Value |
|---|---|
| WP | WP4 — Usage Metering, Budget Control, Cost Attribution, and Dispute-ready Lineage |
| Scope Intake | COMPLETE |
| OpenSpec Change | `add-federated-usage-metering-cost-attribution` |
| OpenSpec Status | CREATED |
| OpenSpec Validation | PASS |
| Implementation Readiness | APPROVED |
| Target Stage | FIRST POC |
| Implementation | IN PROGRESS |
| First Slice | PASS |
| Feature Branch | feature/v9-wp4-usage-metering-cost-attribution |
| develop/v10 | NOT CREATED |
| Branch Head | working tree |

## Scope statement

WP4 defines the governed usage, budget, cost attribution, and dispute-ready
lineage layer for V9.

It reuses V8 Commercialization, Cost, Audit, Evidence, organization identity,
RBAC, and RLS to project usage and cost boundaries across approved execution
records.

It does not create a settlement system, reputation system, or payment flow, and
it does not expand into real billing, invoicing, taxation, or autonomous
financial transfer.

## Existing capability inventory

- V8 Commercialization: budgets, settlements, and commercialization records
  that can be projected as a read-first cost boundary source.
- V8 Cost surfaces: usage and cost-related records that can anchor attribution
  projections.
- Audit / Evidence: lineage, source references, and dispute traceability.
- Organization identity: org ownership, tenancy, and scope boundaries.
- RBAC / RLS: org-safe visibility and filtered access controls.
- Execution records: approved invocation, artifact, evidence, and recovery
  history from WP3.
- Feature Flags: default-off release gating.

## Existing dependency inventory

- Existing usage and cost presentation surfaces.
- Existing audit / lineage and evidence reference flows.
- Existing API auth, error handling, and audit conventions.
- Existing SQLite / `better-sqlite3` data baseline.
- Existing test harnesses for unit, integration, and Playwright coverage.

## GitHub / npm candidate assessment

The following mature open-source candidates are acceptable only as supplements
when the existing AgentHub capability is insufficient:

- `TanStack Table` for tabular cost and budget views when current UI components
  are insufficient.
- `Zod` for shared runtime validation and static inference if repository schema
  helpers are insufficient.
- SQLite FTS5 for local search / filtering if the built-in SQLite baseline is
  sufficient and no separate search service is justified.
- `OpenFGA` only if existing RBAC / RLS cannot represent the dispute and cost
  visibility relationships.

## Reuse decision matrix

| Requirement | Existing AgentHub Capability | Candidate Open-source Project | Selected Approach | Why Reuse Is Sufficient | Required Adapter | License | Maintenance Activity | Security Risk | ABI / Electron Compatibility | Rejected Custom Implementation |
|---|---|---|---|---|---|---|---|---|---|---|
| Usage metering projection | V8 Commercialization / execution records | None | Reuse V8 commercialization and execution evidence first | Existing execution records and commercialization surfaces can anchor read-only usage projection | Projection mapping only | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New metering engine |
| Budget control projection | V8 Commercialization budgets | None | Reuse existing budget records first | Existing budget surfaces already express budget boundaries and constraints | Budget boundary projection | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New budget runtime |
| Cost attribution | V8 Cost surfaces and audit lineage | None | Reuse cost and audit data first | Existing cost and lineage records already support attribution and traceability | Attribution join / projection | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | Separate attribution ledger |
| Dispute-ready lineage | Audit / Evidence and execution history | None | Reuse audit and evidence lineage | Existing records already support traceability for disputes | Read-only lineage join | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | Separate dispute log system |
| Table, filter, and sort UI | Existing table / list components | TanStack Table | Reuse existing components first; assess TanStack Table only if needed | Existing tabular components should cover the baseline | Small table adapter if required | MIT | Active upstream | Low | Compatible with React / Electron | Hand-written full data grid |
| Runtime validation | Existing schema helpers | Zod | Reuse existing schema helpers first; assess Zod only if needed | Existing contracts should cover simple payload validation | Shared validator adapter | MIT | Active upstream | Low | Compatible with Node / Electron | Per-endpoint handwritten validators |

## Build vs Reuse decision

- Default to V8 reuse whenever an existing capability already holds the source
  of truth.
- Add a dependency only when the current repository cannot express the
  requirement with a small adapter.
- Prefer mature open source with active maintenance and compatible licensing
  before writing custom infrastructure.
- Write only the minimum projection, query, and UI glue required for the WP4
  cost and lineage boundary.

## License and supply-chain review

Any new dependency considered for WP4 must record:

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

- A new metering engine.
- A new budget service.
- A new attribution ledger.
- A separate dispute system.
- A separate settlement system at WP4 start.
- A real payment or invoice system.
- A new data grid implementation.
- A new schema-validation framework when existing schema helpers are enough.
- A new authorization plane before proving RBAC / RLS insufficiency.

## Minimal custom code boundary

WP4 may custom-build only:

- execution usage to V9 cost projection mapping;
- budget boundary query composition;
- cost attribution API;
- dispute-ready lineage model;
- limited UI composition;
- targeted business-rule tests.

WP4 must not custom-build:

- a generic metering engine;
- a generic budget system;
- a generic attribution ledger;
- a generic dispute platform;
- a settlement runtime;
- a reputation runtime;
- a payment system;
- a new identity system;
- a new RBAC / RLS system;
- a new audit platform;
- a new feature-flag service.

## In scope

- Usage metering projection.
- Budget control projection.
- Cost attribution projection.
- Dispute-ready lineage projection.
- Execution, artifact, evidence, and recovery lineage joins.
- Org isolation and visibility.
- Read-only UI, API, and permission enforcement for the cost boundary surface.

## Out of scope

- Settlement generation.
- Reputation calculation.
- Real payment gateway.
- Invoice or tax system.
- Automatic funds transfer.
- Open marketplace behavior.
- New Task Runtime.
- New Approval Runtime.
- New Artifact Runtime.
- New settlement runtime.

## OpenSpec classification

The WP4 intake OpenSpec would be classified as:

- scope-only;
- org-scoped;
- read-first;
- no-new-runtime;
- no-settlement;
- no-reputation;
- no-payment.

## Validation summary

- Proposal, design, tasks, and spec are aligned on the same WP4 scope.
- In-scope and out-of-scope boundaries do not drift toward settlement,
  reputation, payment, or new runtime creation.
- Existing V8 authority sources are identified and mapped as the source of
  truth.
- Reuse-first policy is documented in the scope record and the OpenSpec
  artifacts.
- Dependency candidates, license review, and compatibility checks are recorded
  before implementation.

## Implementation readiness summary

- The WP4 OpenSpec is scope-complete for a first POC.
- The WP4 OpenSpec validation is PASS and implementation readiness is
  APPROVED.
- The feature branch `feature/v9-wp4-usage-metering-cost-attribution` has been created.

## Closure evidence

This record is closed when the following exist:

- the WP4 scope intake record and reuse decision matrix;
- the WP4 OpenSpec proposal, design, tasks, and spec;
- the WP4 validation record;
- the WP4 implementation readiness review;
- the WP4 feature branch `feature/v9-wp4-usage-metering-cost-attribution`.
