# Tasks: Federated Execution and Evidence Exchange

## First POC

- [ ] Bind WP3 to the V9 scope intake record and classification ledger.
- [ ] Inventory Task Runtime, Approval Center, Artifact Runtime, Recovery /
  Replay, Federation, RBAC, RLS, Audit, and Feature Flag reuse sources.
- [ ] Evaluate GitHub / npm candidates for request validation, evidence
  display, and authorization gaps.
- [ ] Record reuse rationale, license, maintenance risk, and ABI / Electron
  compatibility for any added dependency.
- [ ] Confirm the canonical `/v9/executions` route and API contract, with
  `/v9/federated-execution` retained as a compatibility alias.
- [ ] Freeze execution request, evidence envelope, artifact return, and
  recovery boundary fields.
- [ ] Document controlled approval, dispatch, recovery, and revocation
  boundaries.
- [ ] Freeze data sovereignty and credential boundary rules.
- [ ] Add targeted unit and API coverage for the control-plane projection.
- [ ] Add Playwright coverage for the federated execution main path.
- [ ] Confirm no new runtime, metering, budget, or settlement path is
  introduced.
- [ ] Confirm the UI stays within the existing AgentHub design system.
- [ ] Confirm the API uses existing auth, error, and audit conventions.

## Deferred beyond WP3

The following items are explicitly out of scope for the WP3 closeout and are
reserved for later work packages:

- Usage metering.
- Budget control.
- Cost attribution.
- Settlement.
- Reputation.
- Real payment processing.
- Invoice or tax systems.
- Open marketplace behavior.
- Arbitrary third-party code installation.
- New task, approval, or artifact runtimes.
