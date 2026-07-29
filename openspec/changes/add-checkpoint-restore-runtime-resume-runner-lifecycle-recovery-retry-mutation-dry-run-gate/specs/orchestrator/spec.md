## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Mutation Dry-Run Gate

AgentHub SHALL provide a read-only checkpoint restore runtime resume runner lifecycle recovery retry mutation dry-run gate after retry execution planning.

#### Scenario: Ready retry execution plan produces dry-run
- **GIVEN** lifecycle recovery retry execution plan is `ready`
- **AND** no project event already uses the derived retry mutation idempotency key
- **WHEN** lifecycle recovery retry mutation dry-run is requested
- **THEN** AgentHub returns `ready`
- **AND** includes a deterministic retry mutation idempotency key, simulated write order, expected future effects, and validation checks
- **AND** does not retry the runner, requeue tasks, mutate leases, write event/outbox rows, or call LangGraph.

#### Scenario: Duplicate retry mutation evidence blocks dry-run
- **GIVEN** an existing project event already uses the derived retry mutation idempotency key
- **WHEN** lifecycle recovery retry mutation dry-run is requested
- **THEN** AgentHub returns `blocked`
- **AND** reports the duplicate event id
- **AND** does not create repair evidence or retry the runner.

#### Scenario: Graph projection reports retry mutation dry-run state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** graph projection reports lifecycle recovery retry mutation dry-run `ready` only after retry execution plan is `ready` and no duplicate event exists
- **AND** otherwise reports `blocked`.
