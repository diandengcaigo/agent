## ADDED Requirements

### Requirement: Checkpoint Resume Restore Mutation Dry-Run Gate

AgentHub SHALL expose a read-only checkpoint resume restore mutation dry-run gate before any checkpoint restore mutation can execute.

#### Scenario: Ready restore mutation dry-run

- **GIVEN** checkpoint resume restore execution plan is ready
- **AND** the plan idempotency key has not already been used
- **AND** the checkpoint and current event cursors do not imply regression
- **AND** rollback prerequisites are present
- **WHEN** the operator requests the restore mutation dry-run
- **THEN** the response SHALL be `ready`
- **AND** it SHALL include simulated impacts and expected write counts
- **AND** it SHALL NOT mutate project state, task state, runner state, queues, checkpoints, approvals, events, or recovery decisions

#### Scenario: Blocked restore mutation dry-run

- **GIVEN** restore execution plan is blocked or simulation checks fail
- **WHEN** the operator requests the restore mutation dry-run
- **THEN** the response SHALL be `blocked`
- **AND** it SHALL include blocked reasons and failed checks
- **AND** it SHALL NOT attempt checkpoint restore, AgentRunner dispatch, queue mutation, or LangGraph execution
