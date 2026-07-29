## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Execution Gate

AgentHub SHALL provide a read-only checkpoint restore runtime resume runner lifecycle recovery retry execution gate after retry post-mutation verification.

#### Scenario: Verified retry intent enables execution entry
- **GIVEN** lifecycle recovery retry post-mutation verification is `ready`
- **AND** retry intent audit event and replay outbox evidence exist
- **AND** retry execution plan, retry execution idempotency key, and failed run context exist
- **WHEN** lifecycle recovery retry execution gate is requested
- **THEN** AgentHub returns `ready`
- **AND** `canEnterRetryExecutionGate` is `true`
- **AND** the only allowed runtime action is operator review of the retry execution gate
- **AND** AgentHub does not retry the runner, requeue tasks, mutate leases, append events/outbox rows, or call LangGraph.

#### Scenario: Missing verified retry intent blocks execution entry
- **GIVEN** retry post-mutation verification is missing, blocked, or incomplete
- **WHEN** lifecycle recovery retry execution gate is requested
- **THEN** AgentHub returns `blocked`
- **AND** `canEnterRetryExecutionGate` is `false`
- **AND** reports failed checks without creating repair evidence or executing a retry.

#### Scenario: Graph projection reports retry execution gate state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** graph projection reports lifecycle recovery retry execution gate `ready` only after retry post-mutation verification is `ready`
- **AND** otherwise reports `blocked`.
