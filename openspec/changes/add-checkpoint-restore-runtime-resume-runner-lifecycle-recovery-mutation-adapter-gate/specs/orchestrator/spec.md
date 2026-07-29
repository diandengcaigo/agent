## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Mutation Adapter Gate

AgentHub SHALL provide an idempotent checkpoint restore runtime resume runner lifecycle recovery mutation adapter gate after recovery mutation dry-run.

#### Scenario: Ready dry-run records recovery intent
- **GIVEN** lifecycle recovery mutation dry-run is `ready`
- **AND** the operator supplies the matching expected idempotency key
- **AND** the operator confirms recovery intent
- **WHEN** lifecycle recovery mutation adapter is executed
- **THEN** AgentHub appends a manual recovery requested project event
- **AND** enqueues replay outbox evidence
- **AND** does not retry the runner, requeue tasks, mutate leases, mark approval executed, or call LangGraph.

#### Scenario: Duplicate mutation is idempotent
- **GIVEN** lifecycle recovery mutation adapter already recorded an event for the expected idempotency key
- **WHEN** the same mutation is requested again
- **THEN** AgentHub returns `already_applied`
- **AND** does not write a second project event or outbox row.

#### Scenario: Graph projection reports recovery mutation state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** graph projection reports lifecycle recovery mutation `executed` when the recovery intent event exists
- **AND** reports `ready` when dry-run is ready but no event exists
- **AND** otherwise reports `blocked`.
