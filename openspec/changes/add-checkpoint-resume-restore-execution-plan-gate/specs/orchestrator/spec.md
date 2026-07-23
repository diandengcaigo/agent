## ADDED Requirements

### Requirement: Checkpoint Resume Restore Execution Plan Gate

AgentHub SHALL expose a read-only checkpoint resume restore execution plan gate before any checkpoint restore or runner resume mutation can execute.

#### Scenario: Ready restore execution plan

- **GIVEN** checkpoint resume restore readiness is ready
- **WHEN** the operator requests the restore execution plan
- **THEN** the response SHALL be `ready`
- **AND** it SHALL include a deterministic idempotency key, touched domains, write order, rollback prerequisites, and human confirmation points
- **AND** it SHALL NOT mutate project state, task state, runner state, queues, checkpoints, approvals, events, or recovery decisions

#### Scenario: Blocked restore execution plan

- **GIVEN** restore readiness is blocked
- **WHEN** the operator requests the restore execution plan
- **THEN** the response SHALL be `blocked`
- **AND** it SHALL include blocked reasons from the readiness gate
- **AND** it SHALL NOT attempt checkpoint restore, AgentRunner dispatch, queue mutation, or LangGraph execution
