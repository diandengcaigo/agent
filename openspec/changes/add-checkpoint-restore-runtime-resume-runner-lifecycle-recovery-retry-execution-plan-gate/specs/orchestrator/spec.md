## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Execution Plan Gate

AgentHub SHALL provide a read-only checkpoint restore runtime resume runner lifecycle recovery retry execution plan gate after recovery post-mutation verification.

#### Scenario: Verified recovery intent produces retry execution plan
- **GIVEN** lifecycle recovery post-mutation verification is `ready`
- **AND** recovery intent audit and outbox evidence exist
- **AND** the failed runner run id is known
- **WHEN** lifecycle recovery retry execution plan is requested
- **THEN** AgentHub returns `ready`
- **AND** includes a deterministic retry execution idempotency key, retry request, execution steps, write order, rollback prerequisites, and human confirmation points
- **AND** does not retry the runner, requeue tasks, mutate leases, write events/outbox rows, or call LangGraph.

#### Scenario: Missing verified evidence blocks retry planning
- **GIVEN** lifecycle recovery post-mutation verification is not `ready`
- **WHEN** lifecycle recovery retry execution plan is requested
- **THEN** AgentHub returns `blocked`
- **AND** explains the missing evidence
- **AND** does not create repair evidence or retry the runner.

#### Scenario: Graph projection reports retry execution plan state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** graph projection reports lifecycle recovery retry execution plan `ready` only after recovery post-mutation verify is `ready`
- **AND** otherwise reports `blocked`.
