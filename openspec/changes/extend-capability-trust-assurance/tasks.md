# Tasks: Extend Capability Trust Assurance

## Scope freeze

- [x] Inventory the current trust-assurance signals available from existing
  source records.
- [x] Separate projection-only signals from future enforceable gates.
- [x] Normalize the evidence fields needed for audit and replay.
- [x] Define the directory filters and risk-grading states that can be exposed
  without becoming a policy engine.
- [x] Confirm signing infrastructure, certificate management, and cross-org
  trust-root work remain out of scope.
- [x] Prepare the implementation-ready follow-up slice once source evidence is
  stable enough to project.

## Deferred implementation

- [ ] Project verified publisher and issuer state.
- [ ] Project digest and signature-backed integrity state where available.
- [ ] Project revocation and expiration state.
- [ ] Add trust-assurance filtering to the federated directory.
- [ ] Add pre-install risk grading to the supply-chain view.
- [ ] Add audit / replay views for normalized verification evidence.
