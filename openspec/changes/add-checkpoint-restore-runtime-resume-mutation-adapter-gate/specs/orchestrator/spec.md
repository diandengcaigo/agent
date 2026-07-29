## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Mutation Adapter Gate

The system SHALL expose a checkpoint restore runtime resume mutation adapter gate that records planned runtime resume evidence after runtime resume dry-run is ready.

#### Scenario: Runtime resume planned evidence is recorded

- **WHEN** runtime resume dry-run is `ready`
- **AND** the caller provides the matching deterministic idempotency key
- **THEN** the adapter SHALL append one `checkpoint.restore.runtime_resume.planned` project event
- **AND** it SHALL enqueue one replay outbox row for that event
- **AND** it SHALL return `executed` with the audit event id, outbox id, write order, and forbidden runtime actions.

#### Scenario: Runtime resume planned evidence is idempotent

- **WHEN** a matching runtime resume planned event already exists
- **THEN** the adapter SHALL return `already_applied`
- **AND** it SHALL NOT append another project event, outbox row, recovery decision, task mutation, queue mutation, lease mutation, runner dispatch, or LangGraph execution.

#### Scenario: Runtime resume planned evidence is blocked

- **WHEN** runtime resume dry-run is blocked
- **OR** the expected idempotency key does not match the dry-run idempotency key
- **THEN** the adapter SHALL reject the mutation
- **AND** it SHALL NOT write project events, outbox rows, recovery decisions, runner state, queue state, task state, lease state, or LangGraph state.
