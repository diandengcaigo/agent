# Tasks: Federated Usage Metering, Budget Control, and Cost Attribution

## Scope intake and classification

- [ ] Bind WP4 to the V9 scope intake record and classification ledger.
- [ ] Inventory V8 Commercialization, V8 Cost, audit / evidence, org
  identity, RBAC, RLS, and WP3 execution references.
- [ ] Evaluate GitHub / npm candidates for usage projection, budget display,
  and authorization gaps.
- [ ] Record reuse rationale, license, maintenance risk, and ABI / Electron
  compatibility for any added dependency.
- [ ] Confirm the canonical `/v9/cost` route and API contract, with
  `/v9/usage` retained as a compatibility alias.
- [ ] Freeze usage event, budget decision, cost attribution, and lineage
  contract fields.
- [ ] Document controlled budget checks, cost attribution, and dispute-ready
  lineage boundaries.
- [ ] Freeze data sovereignty and evidence reference rules.
- [ ] Add targeted unit and API coverage for the cost projection.
- [ ] Add Playwright coverage for the cost boundary main path.
- [ ] Confirm no new runtime, settlement, reputation, or payment path is
  introduced.
- [ ] Confirm the UI stays within the existing AgentHub design system.
- [ ] Confirm the API uses existing auth, error, and audit conventions.

## Deferred beyond WP4

The following items are explicitly out of scope for the WP4 closeout and are
reserved for later work packages:

- Settlement.
- Reputation.
- Real payment processing.
- Invoice or tax systems.
- Automatic funds transfer.
- Open marketplace behavior.
- Arbitrary third-party code installation.
- New metering runtime.
- New cost runtime.
- New settlement runtime.

