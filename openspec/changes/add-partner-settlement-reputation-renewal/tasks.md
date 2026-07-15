# Tasks: Partner Settlement, Reputation, and Renewal

## Scope intake and classification

- [x] Bind WP5 to the V9 scope intake record and classification ledger.
- [x] Inventory WP4 usage metering, WP4 cost attribution, V8 Commercialization,
  audit / evidence, organization identity, RBAC, RLS, and partner / federation
  identity references.
- [ ] Evaluate GitHub / npm candidates only if the existing repository
  surfaces cannot express the review lane with a small adapter.
- [x] Record reuse rationale, license, maintenance risk, and ABI / Electron
  compatibility for any added dependency.
- [x] Confirm the canonical settlement surface and review contract, with
  reputation / renewal and lifecycle feedback retained as projections.
- [x] Freeze settlement draft, reputation / renewal, lifecycle feedback, and
  commercial lineage contract fields.
- [x] Document controlled review actions, dispute evidence, and commercial
  lineage boundaries.
- [x] Freeze data sovereignty and evidence reference rules.
- [x] Add targeted unit and API coverage for the settlement projection.
- [x] Add Playwright coverage for the settlement review main path.
- [x] Confirm no new runtime, payment, bank, invoice, tax, or clearing path is
  introduced.
- [x] Confirm the UI stays within the existing AgentHub design system.
- [x] Confirm the API uses existing auth, error, and audit conventions.

## First POC evidence

- [x] Bind settlement drafts to WP4 cost attribution lineage.
- [x] Expose evidence-backed settlement rationale and trace chain details.
- [x] Project reputation and renewal signals without introducing a runtime.
- [x] Distinguish eligible, review_required, and blocked settlement states.
- [x] Exercise missing lineage, disputed usage, suspended partner, and capability-gap cases.
- [x] Add Playwright coverage for the evidence-backed settlement POC flow.

## Beta follow-up evidence

- [x] Project reputation signals from partner trust and lifecycle state.
- [x] Project renewal signals from credential and lifecycle state.
- [x] Surface partner lifecycle feedback alongside the settlement review lane.
- [x] Exercise revoked partner, capability deprecation, cost mismatch, stale attribution, and expired approval cases.
- [x] Add UI and API error-state coverage for the beta follow-up flow.
- [x] Add Playwright coverage for the beta follow-up flow.

## Deferred beyond WP5

The following items are explicitly out of scope for the WP5 closeout and are
reserved for later work packages:

- Real payment gateway.
- Bank integration.
- Invoice or tax systems.
- Automatic fund transfer.
- Automatic financial clearing.
- Open marketplace behavior.
- Arbitrary third-party code installation.
- New settlement runtime.
- New reputation runtime.
- New payment system.
