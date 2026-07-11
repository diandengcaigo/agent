# AgentHub V8 Federation Runtime Hardening

## Purpose

Records the hardening expectations for future V8 federation surfaces.

## Hardening scope

- Cross-domain identity and trust contracts
- Event replay and recovery
- Sovereign data and retention
- Settlement and billing evidence
- Auto routing, fallback, and rollback

## Exit criteria

- Cross-domain identity is validated with a real partner path.
- Event replay can recover a failed run.
- Sovereign data boundaries are documented and testable.
- Settlement evidence can be linked to a usage record.
- Auto routing can be disabled without breaking the control plane.

## Outcome

V8 federation hardening is not yet complete. This note defines the shape of the future evidence chain.
