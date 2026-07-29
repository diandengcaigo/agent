## ADDED Requirements

### Requirement: Checkpoint Resume Checkpoint Restore Adapter Gate

The system SHALL expose a controlled checkpoint restore adapter gate after checkpoint resume restore post-mutation verification is ready.

#### Scenario: Checkpoint restore adapter gate is ready

- **WHEN** restore post-mutation verification is `ready`
- **AND** the referenced checkpoint snapshot contains a project version and event cursor
- **THEN** the gate SHALL return `ready`
- **AND** it SHALL derive a restored project projection from the checkpoint snapshot
- **AND** it SHALL keep AgentRunner dispatch, queue mutation, task mutation, lease release, node retry, LangGraph execution, remote runner execution, and desktop automation forbidden.

#### Scenario: Checkpoint restore adapter records projection evidence

- **WHEN** the gate is `ready`
- **AND** the operator submits the expected deterministic idempotency key
- **THEN** the adapter SHALL append one recovery decision, one audit event, and one project replay outbox row
- **AND** the response SHALL include the checkpoint id, restore verification id, source recovery ids, restored projection, write order, evidence ids, and forbidden runtime actions
- **AND** it SHALL NOT mutate projects, project tasks, runner leases, queues, AgentRunner state, or LangGraph state.

#### Scenario: Checkpoint restore adapter is repeated

- **WHEN** the same idempotency key has already been applied
- **THEN** the adapter SHALL return `already_applied`
- **AND** it SHALL NOT write duplicate recovery decisions, audit events, or outbox rows.

#### Scenario: Checkpoint restore adapter is blocked

- **WHEN** restore post-mutation verification is blocked or the checkpoint snapshot is incomplete
- **THEN** the adapter SHALL reject execution
- **AND** it SHALL NOT write recovery decisions, audit events, outbox rows, runner state, or task state.
