## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Dry-Run Gate

The system SHALL expose a read-only checkpoint restore runtime resume dry-run gate after checkpoint restore runtime resume execution plan is ready.

#### Scenario: Runtime resume dry-run is ready

- **WHEN** runtime resume execution plan is `ready`
- **AND** the deterministic runtime resume idempotency key is available
- **AND** no existing project event uses the future runtime resume event idempotency key
- **THEN** the dry-run SHALL return `ready`
- **AND** it SHALL expose expected writes for future runtime resume audit event and outbox evidence
- **AND** runner dispatch, runner queue, task lease, worker lease, and LangGraph adapter expected writes SHALL remain zero.

#### Scenario: Runtime resume dry-run is blocked

- **WHEN** the runtime resume execution plan is blocked
- **OR** the deterministic idempotency key is missing
- **OR** an existing project event already uses the future runtime resume event idempotency key
- **THEN** the dry-run SHALL return `blocked`
- **AND** it SHALL explain the failed simulation checks
- **AND** it SHALL NOT write recovery decisions, audit events, outbox rows, runner state, queue state, task state, lease state, or LangGraph state.

#### Scenario: Runtime resume dry-run keeps runtime side effects gated

- **WHEN** the dry-run is generated
- **THEN** AgentRunner dispatch, runner queues, task leases, worker leases, and LangGraph adapter execution SHALL remain forbidden
- **AND** the service SHALL be read-only with no durable writes.
