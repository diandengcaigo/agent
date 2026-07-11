# AgentHub V8 Federation Runtime Hardening

## Purpose

Records the hardening evidence chain for V8 federation surfaces.

## Hardening scope

- Cross-domain identity and trust contracts
- Event replay and recovery
- Sovereign data and retention
- Settlement and billing evidence
- Auto routing, fallback, and rollback

## Evidence chain

| Hardening area | Evidence | Status |
|---|---|---|
| Cross-domain identity and trust contracts | `docs/architecture/authorization-policy-boundaries-openfga-opa.md`, `docs/v8/v8-partner-onboarding-evidence.md` | linked |
| Event replay and recovery | `docs/architecture/runtime-boundaries-temporal-bullmq-nats.md`, `docs/v8/v8-poc-sprint-1-results.md` | linked |
| Sovereign data and retention | `docs/v8/v8-security-guide.md`, `docs/v8/v8-onboarding-kit.md`, `docs/v8/v8-customer-ready-pack.md` | linked |
| Settlement and billing evidence | `docs/v8/v8-partner-onboarding-evidence.md`, `docs/v8/v8-release-manifest.md` | linked |
| Auto routing, fallback, and rollback | `docs/v8/v8-upgrade-rollback-rehearsal.md`, `docs/v8/v8-ga-closeout-plan.md` | linked |

## Exit criteria

- Cross-domain identity is validated with a real partner path.
- Event replay can recover a failed run.
- Sovereign data boundaries are documented and testable.
- Settlement evidence can be linked to a usage record.
- Auto routing can be disabled without breaking the control plane.
- The hardening chain is visible from the docs hub and release manifest.

## Outcome

V8 federation hardening is evidence-linked and ready for runtime validation review.
