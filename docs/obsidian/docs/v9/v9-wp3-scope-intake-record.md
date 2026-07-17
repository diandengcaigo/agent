# AgentHub V9 WP3 Scope Intake Record

## Scope intake status

| Field | Value |
|---|---|
| WP | WP3 — Federated Execution and Evidence Exchange |
| Scope Intake | COMPLETE |
| OpenSpec Change | `add-federated-execution-evidence-exchange` |
| OpenSpec Status | CREATED |
| OpenSpec Validation | PASS |
| Implementation Readiness | APPROVED |
| Target Stage | FIRST POC |
| Implementation | IN PROGRESS |
| First Slice | PASS |
| Feature Branch | `feature/v9-wp3-execution-evidence` |
| develop/v9 | CREATED AND PUSHED |
| Branch Head | `cdd4dfbb` |
| Scope Intake Baseline Snapshot | `4f3cbcb8` |
| Baseline Label | Scope Intake Baseline / Pre-governance Snapshot |

## Scope statement

WP3 defines the governed cross-organization execution and evidence exchange
control plane for V9.

It reuses V8 Federation / Partner Onboarding, the existing Task Runtime and
dispatch harness, the existing Approval Center, the existing Artifact Runtime,
existing recovery and replay services, org identity, RBAC, RLS, audit
lineage, feature flags, and existing credential handling.

It does not create a new Task Runtime, Approval Runtime, Artifact Runtime, or
Federation Runtime, and it does not expand into unrestricted autonomous
cross-organization execution.

## Existing capability inventory

- V8 Federation / Partner Onboarding: partner identity, trust review, runtime
  boundary, revocation, and partner ops evidence.
- Task Runtime and dispatch harness: bounded task scheduling, execution
  attempts, and dispatch evidence.
- Approval Center: durable approval records and operator review state.
- Artifact Runtime: artifact creation, preview, review, and return references.
- Recovery / Replay services: retry, rollback, and replay semantics.
- Organization identity: org ownership, org scope, and tenancy boundaries.
- RBAC / RLS: org-safe read and filtered visibility controls.
- Audit / Evidence Lineage: source references, execution lineage, and dispute
  traces.
- Feature Flags: default-off release gating.
- Credential handling: short-lived access, issuance, rotation, expiry, and
  revocation.

## Existing dependency inventory

- Existing dispatch plan and task result schemas.
- Existing artifact preview / review and artifact reference flows.
- Existing replay and recovery controls.
- Existing API auth, error handling, and audit conventions.
- Existing SQLite / `better-sqlite3` data baseline.
- Existing test harnesses for unit, integration, and Playwright coverage.

## Reuse decision matrix

| Requirement | Existing AgentHub Capability | Candidate Open-source Project | Selected Approach | Why Reuse Is Sufficient | Required Adapter | License | Maintenance Activity | Security Risk | ABI / Electron Compatibility | Rejected Custom Implementation |
|---|---|---|---|---|---|---|---|---|---|---|
| Execution request coordination | Task Runtime and dispatch harness | None | Reuse task runtime and harness | Existing dispatch path already owns bounded task execution | Projection and policy adapter | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New task runtime |
| Approval decisioning | Approval Center | None | Reuse Approval Center | Existing approval records already gate operator decisions | Approval projection adapter | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New approval runtime |
| Artifact return | Artifact Runtime | None | Reuse Artifact Runtime | Existing artifact flow already owns artifact creation and review | Artifact reference adapter | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New artifact runtime |
| Retry / rollback / replay | Recovery / Replay services | None | Reuse existing recovery and replay services | Existing recovery flow already handles bounded retry and rollback | Recovery directive adapter | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | Separate replay service |
| Org isolation and visibility | Org identity, RBAC, RLS | OpenFGA only if required | Reuse existing RBAC / RLS first | Existing permission model already protects org-scoped reads | Visibility query adapter | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New authorization plane |
| Execution and evidence validation | Existing schema helpers and audit lineage | Zod only if required | Reuse existing schema helpers first | Existing contract helpers and lineage already cover the core evidence shape | Evidence envelope adapter | Existing repo dependency | Existing maintenance lane | Medium | Already within shipped stack | Per-endpoint handwritten validators |

## Build vs Reuse decision

- Default to V8 reuse whenever an existing capability already holds the source
  of truth.
- Add a dependency only when the current repository cannot express the
  requirement with a small adapter.
- Prefer mature open source with active maintenance and compatible licensing
  before writing custom infrastructure.
- Write only the minimum projection, query, and UI glue required for the WP3
  control plane.

## License and supply-chain review

Any new dependency considered for WP3 must record:

- license compatibility with the AgentHub repository;
- maintenance activity and upstream health;
- Node / Electron / build / Playwright compatibility;
- security review notes;
- the adapter boundary that keeps the dependency out of the source of truth.

## Dependency maintenance risk

- `Zod`: low risk, mature, and useful only if the existing schema helpers are
  insufficient for a shared execution request or evidence envelope.
- `OpenFGA`: medium risk because it adds a new authorization plane, so it must
  remain conditional until RBAC / RLS are proven insufficient.

## Rejected alternatives

- A dedicated cross-organization executor.
- A separate approval plane.
- A separate artifact service.
- A separate replay service.
- A separate credential broker.
- A marketplace-style distribution layer.

## Minimal custom code boundary

WP3 may custom-build only:

- federated execution request projection;
- execution boundary query composition;
- approval / dispatch coordination API;
- evidence envelope and artifact-return display model;
- limited UI composition;
- targeted security and evidence tests.

WP3 must not custom-build:

- a generic task runtime;
- a generic approval runtime;
- a generic artifact runtime;
- a generic replay service;
- a new identity system;
- a new RBAC / RLS system;
- a new audit platform;
- a new feature-flag service;
- a marketplace.

## In scope

- Federated execution request projection.
- Approval boundary projection.
- Execution boundary projection.
- Artifact return references.
- Evidence envelope projection.
- Recovery / replay boundary projection.
- Revocation and suspension stop conditions.
- Org isolation and credential boundary enforcement.
- Audit lineage and dispute traceability.
- Feature flag default-off behavior.
- Read-only UI and API projections for the control plane.

## Out of scope

- New task runtime.
- New approval runtime.
- New artifact runtime.
- New federation runtime.
- Unapproved autonomous cross-organization execution.
- Arbitrary third-party code installation.
- Marketplace behavior.
- Usage metering.
- Budget control.
- Cost attribution.
- Settlement.
- Reputation.
- Real payment gateway.
- Invoice or tax system.

## OpenSpec classification

The WP3 intake OpenSpec is classified as:

- scope-first;
- org-scoped;
- policy-coordinated;
- no-new-runtime;
- no-unapproved-autonomous-execution;
- no-metering;
- no-settlement.

## Validation summary

- Existing V8 authority sources are identified and mapped as the source of
  truth.
- Reuse-first policy is documented in the scope record and the OpenSpec
  artifacts.
- Dependency candidates, license review, and compatibility checks are recorded
  before implementation.
- The federated execution and evidence exchange OpenSpec is created after the
  intake gates are closed.

## Implementation readiness summary

- The WP3 scope intake is complete.
- The federated execution and evidence exchange OpenSpec is created.
- OpenSpec validation is PASS and implementation readiness is APPROVED.
- The feature branch has not been created yet.

## Closure evidence

This record is closed when the following exist:

- the WP3 scope intake record and reuse decision matrix;
- the WP3 OpenSpec proposal, design, tasks, and spec;
- the WP3 validation record;
- the WP3 implementation readiness review;
- the WP3 feature branch, once implementation authorization is granted.
