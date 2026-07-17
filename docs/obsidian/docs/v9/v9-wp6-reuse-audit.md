# AgentHub V9 WP6 Reuse Audit

## Audit status

| Field | Value |
|---|---|
| Work Package | WP6 — Customer Validation and Network Operations |
| Audit Scope | Reuse analysis for customer validation evidence, network operations review, and validation-ledger closure |
| Audit Result | PASS |
| Scope Intake | COMPLETE |
| Scope Freeze | COMPLETE |
| OpenSpec Change | `add-customer-validation-network-operations` |
| OpenSpec Validation | NOT STARTED |
| Implementation Readiness | NOT STARTED |
| Feature Branch | NOT CREATED |
| Branch Head | `ff175ea2` |

## Reuse mandate

WP6 must reuse the following authority sources:

- WP1 partner and capability surfaces
- WP2 supply-chain and provenance evidence
- WP3 execution and evidence exchange
- WP4 usage metering and cost attribution
- WP5 settlement, reputation, renewal, and lifecycle feedback
- Audit / Evidence
- Organization / RBAC / RLS
- Validation and implementation ledgers

These sources already provide the evidence chain that WP6 needs to model
customer validation and network operations without inventing a new runtime.

## Reuse decision matrix

| Requirement | Existing AgentHub Capability | Candidate Open-source Project | Selected Approach | Why Reuse Is Sufficient | Required Adapter | License | Maintenance Activity | Security Risk | ABI / Electron Compatibility | Rejected Custom Implementation |
|---|---|---|---|---|---|---|---|---|---|---|
| Customer validation evidence model | Validation ledger, RFC scenarios, WP1-WP5 evidence | None | Reuse frozen evidence and ledger records first | The repository already retains the scenario and evidence chain required for customer validation | Validation evidence projection | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New validation runtime |
| Network operations review model | Existing management / audit / release review surfaces | None | Reuse existing review surfaces first | The repository already exposes operator-facing review and audit paths | Summary / review adapter | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New network operations runtime |
| Scenario replay and release evidence | Playwright harness, release records, and audit lineage | None | Reuse existing harnesses first | End-to-end validation already exists in the repo and can be repurposed for customer validation evidence | Harness wiring | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New scenario engine |
| Org isolation and visibility | Organization identity, RBAC, RLS | OpenFGA only if required | Reuse existing RBAC / RLS first | Existing tenancy and policy boundaries already gate visibility | Visibility query adapter | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New authorization plane |
| Table, filter, and sort UI | Existing table / list components | TanStack Table | Reuse existing components first; assess TanStack Table only if needed | Existing table surface should cover the baseline | Small table adapter if required | MIT | Active upstream | Low | Compatible with React / Electron | Hand-written full data grid |
| Runtime validation | Existing schema helpers | Zod | Reuse existing schema helpers first; assess Zod only if needed | Existing contract helpers should cover simple payload validation | Shared validator adapter | MIT | Active upstream | Low | Compatible with Node / Electron | Per-endpoint handwritten validators |

## Required reuse

WP6 shall treat the following as the source of truth:

- WP1 partner and capability evidence for customer / partner identity
- WP2 supply-chain evidence for capability provenance and versioning
- WP3 execution and evidence exchange for scenario replay
- WP4 usage metering and cost attribution for ledger continuity
- WP5 settlement, reputation, renewal, and lifecycle feedback for partner state
- Audit / Evidence for lineage and traceability
- Organization identity and RBAC / RLS for visibility and scope control
- Validation and implementation ledgers for phase history and closure evidence

## Candidate evaluation

The following candidates are acceptable only if the repository surfaces prove
insufficient:

- TanStack Table for review-heavy validation tables
- Zod for shared validation
- SQLite FTS5 for local filtering / search
- OpenFGA only if RBAC / RLS cannot express the visibility model

## Explicit prohibitions

WP6 must not introduce:

- a new validation runtime
- a new network operations runtime
- a customer-success marketplace
- a payment gateway
- bank interfaces
- invoice / tax systems
- automatic financial clearing
- a new organization ledger

## Audit conclusion

WP6 reuse analysis is complete.
The current repository already provides the source-of-truth surfaces needed to
freeze the WP6 boundary without inventing a new runtime.

## Next gate

The next permitted step is WP6 OpenSpec validation, followed by
implementation readiness only after the WP6 OpenSpec passes review.
