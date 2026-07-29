## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Execution Plan Gate

The system SHALL expose a read-only checkpoint restore runtime resume execution plan gate after checkpoint restore runtime resume readiness is ready.

#### Scenario: Runtime resume execution plan is ready

- **WHEN** runtime resume readiness is `ready`
- **AND** checkpoint id, checkpoint restore decision id, and resume approval id are present
- **THEN** the execution plan SHALL return `ready`
- **AND** it SHALL expose a deterministic runtime resume idempotency key
- **AND** it SHALL expose touched domains, write order, rollback prerequisites, human confirmation points, validation checks, and forbidden runtime actions.

#### Scenario: Runtime resume execution plan is blocked

- **WHEN** runtime resume readiness is blocked
- **THEN** the execution plan SHALL return `blocked`
- **AND** it SHALL explain the missing or failed readiness evidence
- **AND** it SHALL NOT write recovery decisions, audit events, outbox rows, runner state, queue state, task state, lease state, or LangGraph state.

#### Scenario: Runtime resume execution plan keeps runtime side effects gated

- **WHEN** the execution plan is generated
- **THEN** AgentRunner dispatch, runner queues, task leases, worker leases, and LangGraph adapter execution SHALL be modeled as unchanged
- **AND** audit evidence SHALL be modeled only as a future write owned by a later mutation gate.
