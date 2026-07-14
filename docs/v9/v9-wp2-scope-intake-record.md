# AgentHub V9 WP2 Scope Intake Record

## Scope intake status

| Field | Value |
|---|---|
| WP | WP2 — Skill and Industry Pack Supply Chain |
| Scope Intake | COMPLETE |
| OpenSpec Change | `add-federated-capability-supply-chain` |
| OpenSpec Status | CREATED |
| OpenSpec Validation | PASS |
| Implementation Readiness | APPROVED |
| Target Stage | FIRST POC |
| Implementation | READY TO START |
| First Slice | NOT STARTED |
| Feature Branch | `feature/v9-wp2-capability-supply-chain` |
| develop/v9 | CREATED AND PUSHED |
| Branch Head | `d39a080de4fd6abed2cc435157e92ed03a9df066` |

## Scope statement

WP2 formalizes the existing skill evolution and industry pack registry surfaces
as a federated capability supply chain projection.

It reuses V8 Skill Evolution, Industry Pack, Federation, Trust, Audit, org
identity, RBAC, RLS, and version lineage surfaces.

It does not create a new Skill Runtime or Industry Pack Runtime, and it does
not expand into arbitrary marketplace behavior or unrestricted third-party code
installation.

## Existing capability inventory

- V8 Skill Evolution Registry: skill CRUD, import / export, usage tracking, and
  registry visibility.
- V8 Industry Pack Registry: pack metadata, component references, versioning,
  installation evidence, and lifecycle state.
- V8 Federation / Partner Onboarding: partner identity, trust review, runtime
  boundary, revocation, and partner ops evidence.
- Organization identity: org ownership, org scope, and tenancy boundaries.
- RBAC / RLS: org-safe read and filtered visibility controls.
- Audit / Evidence Lineage: source references and review lineage.
- Feature Flags: default-off release gating.

## Existing dependency inventory

- Existing registry and lifecycle presentation surfaces.
- Existing package / bundle validation utilities.
- Existing API auth, error handling, and audit conventions.
- Existing SQLite / `better-sqlite3` data baseline.
- Existing test harnesses for unit, integration, and Playwright coverage.

## GitHub / npm candidate assessment

The following mature open-source candidates are acceptable only as supplements
when the existing AgentHub capability is insufficient:

- `TanStack Table` for table primitives, sorting, filtering, and grouping if the
  current UI components do not cover the supply-chain views.
- `Zod` for shared runtime validation and static inference if repository schema
  helpers are insufficient.
- SQLite FTS5 for local full-text search if the current SQLite baseline is
  sufficient and no separate search service is justified.

OpenFGA is intentionally not a default WP2 candidate; the reuse path should
first prove that existing RBAC / RLS can represent skill and pack visibility.

## Reuse decision matrix

| Requirement | Existing AgentHub Capability | Candidate Open-source Project | Selected Approach | Why Reuse Is Sufficient | Required Adapter | License | Maintenance Activity | Security Risk | ABI / Electron Compatibility | Rejected Custom Implementation |
|---|---|---|---|---|---|---|---|---|---|---|
| Skill registry projection | V8 Skill Evolution Registry | None | Reuse V8 Skill Evolution Registry | Existing registry already holds source-of-truth skill metadata and lifecycle evidence | Projection mapping only | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New Skill master data store |
| Industry pack projection | V8 Industry Pack Registry | None | Reuse V8 Industry Pack Registry | Existing pack registry already holds pack metadata, lineage, and lifecycle evidence | Projection mapping only | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New Pack master data store |
| Cross-org publish visibility | V8 Federation / Partner Onboarding | None | Reuse federation identity and trust review | Existing partner trust and org identity already gate visibility | Visibility query composition only | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New trust plane |
| Source and version lineage | Audit / Evidence Lineage | None | Reuse audit lineage | Existing lineage already records source references and review history | Read-only lineage join | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | Separate audit log system |
| Table, filter, and sort UI | Existing table / list components | TanStack Table | Reuse existing components first; assess TanStack Table only if needed | Existing table surface should cover the baseline | Small table adapter if required | MIT | Active upstream | Low | Compatible with React / Electron | Hand-written full data grid |
| Runtime validation | Existing schema helpers | Zod | Reuse existing schema helpers first; assess Zod only if needed | Existing contract helpers should cover simple payload validation | Shared validator adapter | MIT | Active upstream | Low | Compatible with Node / Electron | Per-endpoint handwritten validators |

## Build vs Reuse decision

- Default to V8 reuse whenever an existing capability already holds the source
  of truth.
- Add a dependency only when the current repository cannot express the
  requirement with a small adapter.
- Prefer mature open source with active maintenance and compatible licensing
  before writing custom infrastructure.
- Write only the minimum projection, query, and UI glue required for the WP2
  supply-chain surface.

## License and supply-chain review

Any new dependency considered for WP2 must record:

- license compatibility with the AgentHub repository;
- maintenance activity and upstream health;
- Node / Electron / build / Playwright compatibility;
- security review notes;
- the adapter boundary that keeps the dependency out of the source of truth.

## Dependency maintenance risk

- `TanStack Table`: low risk, mature, and well maintained, but it must not
  become a custom grid replacement.
- `Zod`: low risk, mature, but avoid replacing existing validators where the
  repository already has a simpler contract path.
- SQLite FTS5: low risk because it stays inside the current SQLite baseline.

## Rejected alternatives

- A second Skill master-data store.
- A second Industry Pack master-data store.
- A separate marketplace layer.
- A separate search cluster at WP2 start.
- A new data grid implementation.
- A new schema-validation framework when existing schema helpers are enough.
- A new authorization plane before proving RBAC / RLS insufficiency.

## Minimal custom code boundary

WP2 may custom-build only:

- V8 source to V9 supply-chain projection mapping.
- cross-organization visibility query composition.
- supply-chain aggregation API.
- capability display model.
- limited UI composition.
- targeted business-rule tests.

WP2 must not custom-build:

- a generic full-text search engine;
- a generic data grid;
- a generic schema validator;
- a new identity system;
- a new RBAC / RLS system;
- a new audit platform;
- a new feature-flag service;
- a new Skill runtime;
- a new Industry Pack runtime.

## In scope

- Skill registry projection.
- Industry pack registry projection.
- Partner identity reference.
- Organization ownership projection.
- Trust status projection.
- Lifecycle status projection.
- Source, version, signature, and revocation projection.
- Visibility boundary and organization isolation.
- Search, filter, and discovery.
- Audit lineage.
- Feature flag default-off behavior.
- Read-only UI, API, and permission enforcement for the supply-chain surface.

## Out of scope

- Remote task execution.
- Cross-organization task routing.
- Artifact exchange.
- Evidence exchange.
- Usage metering.
- Budget control.
- Cost attribution.
- Settlement draft generation.
- Partner reputation calculation.
- Arbitrary marketplace behavior.
- Skill installation execution.
- Industry pack installation execution.
- New Task Runtime.
- New Approval Runtime.
- New Artifact Runtime.
- New Skill Runtime.
- New Industry Pack Runtime.

## OpenSpec classification

The WP2 intake OpenSpec is classified as:

- scope-only;
- org-scoped;
- read-first;
- no-new-runtime;
- no-remote-execution.

## Validation summary

- Existing V8 authority sources are identified and mapped as the source of
  truth.
- Reuse-first policy is documented in the scope record and the OpenSpec
  artifacts.
- Dependency candidates, license review, and compatibility checks are recorded
  before implementation.
- The federated capability supply-chain OpenSpec is created after the intake
  gates are closed.

## Implementation readiness summary

- The WP2 scope intake is complete.
- The federated capability supply-chain OpenSpec is created.
- OpenSpec validation is PASS and implementation readiness is APPROVED.
- The feature branch `feature/v9-wp2-capability-supply-chain` has been created
  from the approved `develop/v9` baseline.

## OpenSpec validation gates

The WP2 OpenSpec must satisfy the following before implementation is allowed:

- [ ] V8 Skill Evolution, Industry Pack, Federation, Trust, Audit, and Feature
  Flag capabilities have been inventoried.
- [ ] Every added dependency has a reuse rationale, license note, and
  maintenance-risk note.
- [ ] Existing authority data sources are not copied.
- [ ] No new runtime is introduced.
- [ ] Every custom module explains why the open-source alternative is not
  sufficient.
- [ ] Any new dependency is validated against Node, Electron, build, and
  Playwright compatibility.
- [ ] `better-sqlite3` ABI sequence remains unchanged.
- [ ] The UI continues to use the existing AgentHub design system.
- [ ] The API continues to use the existing auth, error, and audit conventions.

## Closure evidence

This record is closed when the following exist:

- the WP2 scope intake record and reuse decision matrix;
- the WP2 OpenSpec proposal, design, tasks, and spec;
- the WP2 validation record;
- the WP2 implementation readiness review;
- the WP2 feature branch `feature/v9-wp2-capability-supply-chain`.
