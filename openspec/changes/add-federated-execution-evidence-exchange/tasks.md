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

## Beta Follow-up

- [x] Add recovery and replay projection support to the execution surface.
- [x] Expose credential boundary, input classification, execution window, partner status, capability status, and replay reference in the execution detail view.
- [x] Expose replay reference and anomaly status in the evidence detail view.
- [x] Add recovery checkpoint and decision projection data to the WP3 execution snapshot.
- [x] Add a federated execution recovery API route and compatibility alias.
- [x] Validate revoked, suspended, and expired execution rejection behavior through the invocation route.
- [x] Add organization-scoped recovery coverage to the Playwright main path.
- [x] Re-run targeted Vitest, typecheck, production build, and Playwright validation.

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
