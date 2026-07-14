# Tasks: Federated Partner and Capability Directory

## First POC

- [x] Bind WP1 to the V9 scope intake record and classification ledger.
- [x] Inventory V8 Federation, Skill, Industry Pack, RBAC, Audit, and Feature
  Flag reuse sources.
- [x] Evaluate GitHub / npm candidates for table, validation, search, and
  authorization gaps.
- [x] Record reuse rationale, license, maintenance risk, and ABI / Electron
  compatibility for every added dependency.
- [x] Confirm the canonical `/v9/directory` route and directory API contract.
- [x] Freeze partner and capability projection fields and org isolation rules.
- [x] Document controlled draft edit boundaries for directory metadata only.
- [x] Document feature flag default-off behavior for the directory surface.
- [x] Add targeted unit and API coverage for the directory projection.
- [x] Add Playwright coverage for the directory main path.
- [x] Confirm no install, invoke, remote execution, or new runtime is
  introduced.
- [x] Confirm the UI stays within the existing AgentHub design system.
- [x] Confirm the API uses existing auth, error, and audit conventions.

## Deferred beyond WP1

The following items are explicitly out of scope for the WP1 closeout and are
reserved for later work packages:

- Lifecycle mutation workflows.
- Capability publish approval workflow.
- Install and invoke execution flows.
- Cross-organization routing.
- Settlement, reputation, or metering integration.
- OpenFGA or other authorization overlay only if RBAC / RLS prove
  insufficient.
