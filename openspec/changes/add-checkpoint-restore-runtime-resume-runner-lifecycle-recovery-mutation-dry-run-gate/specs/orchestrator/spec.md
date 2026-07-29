## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Mutation Dry-Run Gate

AgentHub SHALL provide a read-only checkpoint restore runtime resume runner lifecycle recovery mutation dry-run gate after recovery execution planning and before any recovery mutation adapter.

#### Scenario: Ready recovery execution plan produces dry-run
- **GIVEN** lifecycle recovery execution plan is `ready`
- **AND** it has a deterministic recovery execution idempotency key
- **WHEN** lifecycle recovery mutation dry-run is requested
- **THEN** AgentHub returns `ready`
- **AND** includes a deterministic mutation dry-run idempotency key
- **AND** includes simulated write order and expected future effects
- **AND** does not retry the runner, requeue tasks, mutate leases, write project event/outbox rows, or call LangGraph.

#### Scenario: Non-ready recovery execution plan blocks dry-run
- **GIVEN** lifecycle recovery execution plan is not `ready`
- **WHEN** lifecycle recovery mutation dry-run is requested
- **THEN** AgentHub returns `blocked`
- **AND** includes failed checks explaining the blocker
- **AND** does not perform runtime side effects.

#### Scenario: Graph projection reports mutation dry-run state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** graph projection reports lifecycle recovery mutation dry-run `ready` only when the recovery execution plan is ready
- **AND** otherwise reports lifecycle recovery mutation dry-run `blocked`.
