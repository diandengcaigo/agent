# AgentHub V9 WP1 Scope Intake Record

## Scope intake status

| Field | Value |
|---|---|
| WP | WP1 — Federated Partner and Capability Directory |
| Scope Intake | COMPLETE |
| OpenSpec Change | `add-federated-partner-capability-directory` |
| OpenSpec Status | CREATED |
| OpenSpec Validation | PASS |
| Implementation Readiness | APPROVED |
| Target Stage | FIRST POC |
| Implementation | COMPLETE |
| First Slice | PASS |
| Feature Branch | `feature/v9-wp1-federated-directory` |
| develop/v9 | CREATED AND PUSHED |
| Branch Head | `267878b61110a6773ec198de09699c4d6261de24` |

## Scope statement

WP1 establishes a cross-organization Partner and Capability directory projection
that is discoverable, auditable, and permission-controlled.

It reuses V8 federation identity, skill registry, industry pack registry,
organization identity, RBAC, RLS, audit lineage, and feature flags.

It does not trigger remote execution, installation, invocation, settlement, or
new runtime creation.

## Existing capability inventory

- V8 Federation / Partner Onboarding: partner identity, trust review, runtime
  boundary, revocation, and partner ops evidence.
- V8 Skill Evolution Registry: skill CRUD, versioning, import / export,
  usage metadata, and registry visibility.
- V8 Industry Pack Registry: pack metadata, component references, versioning,
  and installation evidence.
- Organization identity: org ownership, org scope, and tenancy boundaries.
- RBAC / RLS: org-safe read and filtered visibility controls.
- Audit / Evidence Lineage: source references and review lineage.
- Feature Flags: default-off release gating.

## Existing dependency inventory

- Existing directory-related UI patterns and tables.
- Existing API auth, error handling, and audit conventions.
- Existing schema validation conventions in the repository.
- Existing SQLite / `better-sqlite3` data baseline.
- Existing test harnesses for unit, integration, and Playwright coverage.

## GitHub / npm candidate assessment

The following mature open-source candidates are acceptable only as supplements
when the existing AgentHub capability is insufficient:

- `TanStack Table` for table primitives, sorting, filtering, and grouping when
  the current UI components cannot cover the need.
- `Zod` for shared runtime validation and static inference when repository
  schema helpers are insufficient.
- SQLite FTS5 for local full-text search if the built-in SQLite search baseline
  is enough and no separate search service is justified.
- `OpenFGA` only if existing RBAC / RLS cannot represent the customer /
  partner / capability visibility relationships.

## Reuse decision matrix

| Requirement | Existing AgentHub Capability | Candidate Open-source Project | Selected Approach | Why Reuse Is Sufficient | Required Adapter | License | Maintenance Activity | Security Risk | ABI / Electron Compatibility | Rejected Custom Implementation |
|---|---|---|---|---|---|---|---|---|---|---|
| Partner 身份与 Trust 状态 | V8 Federation / Partner Onboarding | None | Reuse V8 Federation / Partner Onboarding | Existing trust review and partner evidence already exist | Projection mapping only | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New Partner master data store |
| Skill 目录 | V8 Skill Evolution Registry | None | Reuse V8 Skill Evolution Registry | Existing skill registry already exposes versioned metadata | Directory projection mapping | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | Rewriting Skill CRUD / import / export |
| Industry Pack 目录 | V8 Industry Pack Registry | None | Reuse V8 Industry Pack Registry | Existing pack registry already exposes pack metadata and lineage | Directory projection mapping | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New Pack install runtime |
| 组织隔离 | Organization / RBAC / RLS | None | Reuse organization and RBAC / RLS | Existing tenancy and policy boundaries already gate visibility | Query composition only | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New permission middleware |
| 审计与血缘 | Audit / Evidence Lineage | None | Reuse audit lineage | Existing evidence chain already explains source records | Read-only lineage join | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | Separate audit log system |
| Feature Flag | Existing feature-flag infrastructure | None | Reuse feature flags | Default-off gating already exists in the product | Flag wiring only | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New V9 flag service |
| 表格、筛选、排序 | Existing table / list components | TanStack Table | Reuse existing components first; assess TanStack Table only if needed | Existing table surface should cover the baseline; TanStack Table is a framework for gaps | Small table adapter if required | MIT | Active upstream | Low | Compatible with React / Electron | Hand-written full Data Grid |
| API 输入验证 | Existing schema helpers | Zod | Reuse existing schema helpers first; assess Zod only if needed | Existing contracts should cover simple payload validation; Zod is the fallback for shared runtime validation | Shared validator adapter | MIT | Active upstream | Low | Compatible with Node / Electron | Per-endpoint handwritten validators |
| 本地全文检索 | SQLite query layer | SQLite FTS5 | Prefer SQLite FTS5 if the existing SQLite baseline is sufficient | Local SQLite search avoids a second service and matches the repository baseline | Search index / query adapter | SQLite / bundled | Low operational overhead | Low | Native to SQLite / better-sqlite3 | Elasticsearch at WP1 start |
| 复杂关系授权 | Existing RBAC / RLS | OpenFGA | Reuse RBAC / RLS first; evaluate OpenFGA only if the relationship model cannot be expressed | Existing controls should cover org-scoped visibility first | Policy adapter only if needed | Apache 2.0 | Active upstream | Medium | External service consideration | New custom authorization plane |

## Build vs Reuse decision

- Default to V8 reuse whenever an existing capability already holds the source
  of truth.
- Add a dependency only when the current repository cannot express the
  requirement with a small adapter.
- Prefer mature open source with active maintenance and compatible licensing
  before writing custom infrastructure.
- Write only the minimum projection, query, and UI glue required for the WP1
  directory surface.

## License and supply-chain review

Any new dependency considered for WP1 must record:

- license compatibility with the AgentHub repository;
- maintenance activity and upstream health;
- Node / Electron / build / Playwright compatibility;
- security review notes;
- the adapter boundary that keeps the dependency out of the source of truth.

## Dependency maintenance risk

- `TanStack Table`: low risk, mature, widely used, but it must not become a
  custom grid replacement.
- `Zod`: low risk, mature, but avoid replacing existing validators where the
  repository already has a simpler contract path.
- SQLite FTS5: low risk because it stays inside the current SQLite baseline.
- `OpenFGA`: moderate risk because it adds an external authorization model and
  should only be introduced if RBAC / RLS cannot express the visibility rules.

## Rejected alternatives

- A second Partner master-data store.
- A second Skill registry.
- A second Industry Pack registry.
- A separate search cluster at WP1 start.
- A new Data Grid implementation.
- A new schema-validation framework when existing schema helpers are enough.
- A new authorization plane before proving RBAC / RLS insufficiency.

## Minimal custom code boundary

WP1 may custom-build only:

- V8 source to V9 directory projection mapping.
- cross-organization visibility query composition.
- directory aggregation API.
- capability display model.
- limited UI composition.
- targeted business-rule tests.

WP1 must not custom-build:

- a generic full-text search engine;
- a generic data grid;
- a generic schema validator;
- a new identity system;
- a new RBAC / RLS system;
- a new audit platform;
- a new feature-flag service;
- a new Skill / Pack registry;
- a new Federation runtime.

## In scope

- Partner directory projection.
- Capability directory projection.
- Partner identity reference.
- Organization ownership projection.
- Trust status projection.
- Runtime boundary summary.
- Credential lifecycle status projection.
- Capability metadata projection.
- Skill and Industry Pack references.
- Capability version projection.
- Visibility boundary and organization isolation.
- Search, filter, and discovery.
- Lifecycle status projection.
- Audit lineage.
- Feature flag default-off behavior.
- Read-only UI, API, and permission enforcement for the directory surface.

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
- Capability publish approval flow.
- Skill or pack installation implementation.
- New Task Runtime.
- New Approval Runtime.
- New Artifact Runtime.

## OpenSpec classification

The WP1 intake OpenSpec is classified as:

- scope-only;
- org-scoped;
- read-first;
- no-new-runtime;
- no-remote-execution.

## Validation summary

- Proposal, design, tasks, and spec are aligned on the same WP1 scope.
- In-scope and out-of-scope boundaries do not drift toward remote execution,
  evidence exchange, metering, settlement, or new runtime creation.
- Existing V8 authority sources are identified and mapped as the source of
  truth.
- Reuse-first policy is documented in the scope record and the OpenSpec
  artifacts.
- Dependency candidates, license review, and compatibility checks are recorded
  before implementation.

## Implementation readiness summary

- The WP1 OpenSpec is scope-complete for a first POC.
- The feature branch `feature/v9-wp1-federated-directory` was created from the
  approved `develop/v9` baseline and merged back into `develop/v9`.
- WP1 implementation is complete and the work package is closed.

## OpenSpec validation gates

The WP1 OpenSpec validation gates were satisfied before implementation and
merge:

- [x] V8 Federation, Skill, Industry Pack, RBAC, Audit, and Feature Flag
  capabilities have been inventoried.
- [x] Every added dependency has a reuse rationale, license note, and
  maintenance-risk note.
- [x] Existing authority data sources are not copied.
- [x] No new runtime is introduced.
- [x] Every custom module explains why the open-source alternative is not
  sufficient.
- [x] Any new dependency is validated against Node, Electron, build, and
  Playwright compatibility.
- [x] `better-sqlite3` ABI sequence remains unchanged.
- [x] The UI continues to use the existing AgentHub design system.
- [x] The API continues to use the existing auth, error, and audit conventions.

## Closure evidence

This record is closed when the following exist:

- the OpenSpec change folder and its proposal, design, tasks, and spec;
- the updated V9 classification ledger entry;
- the updated activation record showing WP1 scope intake complete;
- the WP1 feature branch `feature/v9-wp1-federated-directory`;
- the merge commit `267878b61110a6773ec198de09699c4d6261de24` on
  `develop/v9`.
