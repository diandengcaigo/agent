## ADDED Requirements

### Requirement: Checkpoint Resume Restore Mutation Adapter Gate

The system SHALL expose a gated checkpoint resume restore mutation adapter that records restore intent only after the restore mutation dry-run is ready.

#### Scenario: Ready restore dry-run records intent evidence

- **WHEN** an operator submits a project, optional approval id, expected idempotency key, and actor id for a ready restore mutation dry-run
- **THEN** the system SHALL create one recovery decision, one audit event, and one outbox row
- **AND** the response SHALL expose the recovery decision id, audit event id, idempotency key, executed write count, and forbidden runtime actions
- **AND** the system SHALL NOT restore checkpoint state, modify runner state, dispatch any runner, or invoke LangGraph

#### Scenario: Duplicate restore idempotency is harmless

- **WHEN** the same restore idempotency key has already been recorded
- **THEN** the system SHALL return `already_applied`
- **AND** the system SHALL NOT write duplicate decisions, events, approvals, checkpoints, or outbox rows

#### Scenario: Blocked dry-run rejects mutation

- **WHEN** the restore mutation dry-run is blocked
- **THEN** the system SHALL reject the mutation request with a conflict
- **AND** the system SHALL NOT mutate persistent state
