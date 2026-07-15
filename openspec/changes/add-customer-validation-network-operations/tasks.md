# Tasks: Customer Validation and Network Operations

## Scope intake and classification

- [x] Bind WP6 to the V9 scope intake record and classification ledger.
- [x] Inventory WP1 partner and capability evidence, WP2 supply-chain
  evidence, WP3 execution and evidence exchange, WP4 usage / cost lineage, WP5
  settlement / reputation / renewal, audit / evidence, organization identity,
  RBAC, and RLS references.
- [x] Record reuse rationale, license, maintenance risk, and ABI / Electron
  compatibility for any added dependency.
- [x] Confirm the canonical validation surface and review contract, with
  partner onboarding feedback, capability adoption feedback, and network
  operations summaries retained as projections.
- [x] Freeze validation evidence, onboarding feedback, adoption feedback,
  renewal signals, and network operations summary contract fields.
- [x] Document controlled validation actions and evidence boundaries.
- [x] Freeze data sovereignty and evidence reference rules.
- [x] Add targeted unit and API coverage for the validation projection.
- [x] Add Playwright coverage for the validation review main path.
- [x] Confirm no new runtime, payment, bank, invoice, tax, marketplace, or
  clearing path is introduced.
- [x] Confirm the UI stays within the existing AgentHub design system.
- [x] Confirm the API uses existing auth, error, and audit conventions.

## Validation evidence

- [x] Bind validation views to WP1-WP5 evidence lineage.
- [x] Expose evidence-backed validation rationale and trace chain details.
- [x] Project partner onboarding and capability adoption feedback without
  introducing a runtime.
- [x] Distinguish review_required, blocked, and ready validation states.
- [ ] Exercise missing lineage, disputed usage, suspended partner, and
  capability-gap cases.
- [ ] Add Playwright coverage for the evidence-backed validation flow.

## Network operations follow-up

- [ ] Project network operations summaries from partner trust and lifecycle
  state.
- [ ] Surface customer validation feedback alongside the network operations
  review lane.
- [ ] Exercise revoked partner, capability deprecation, cost mismatch, stale
  attribution, and expired approval cases.
- [ ] Add UI and API error-state coverage for the follow-up flow.
- [ ] Add Playwright coverage for the follow-up flow.

## Final validation evidence

- [ ] Confirm validation evidence lineage binding remains intact.
- [ ] Confirm cost / usage trace preservation.
- [ ] Confirm partner onboarding and adoption evidence remain traceable.
- [ ] Confirm partner lifecycle transitions remain consistent.
- [ ] Confirm RBAC and organization isolation remain complete.
- [ ] Confirm all exception states remain deterministic.
- [ ] Confirm no real settlement or payment execution was introduced.

## Closeout evidence

- [ ] Merge the feature branch into `develop/v9`.
- [ ] Run post-merge verification on `develop/v9`.
- [ ] Normalize the WP6 governance records.

## Deferred beyond WP6

The following items are explicitly out of scope for the WP6 closeout and are
reserved for later work packages:

- Real payment gateway.
- Bank integration.
- Invoice or tax systems.
- Automatic fund transfer.
- Automatic financial clearing.
- Open marketplace behavior.
- Arbitrary third-party code installation.
- New validation runtime.
- New network operations runtime.
- New payment system.
