## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Outcome Mutation Adapter Gate

AgentHub SHALL provide a write-capable checkpoint restore runtime resume runner lifecycle recovery retry outcome mutation adapter gate after retry outcome mutation dry-run is ready.

#### Scenario: Ready retry outcome dry-run executes retry outcome mutation
- **GIVEN** the retry outcome mutation dry-run is `ready`
- **AND** the deterministic retry outcome mutation idempotency key is available
- **WHEN** retry outcome mutation execution is requested with `confirmRetryOutcomeMutation=true`
- **THEN** AgentHub returns `executed`
- **AND** writes the retry outcome recovery request event and replay outbox evidence in one transaction
- **AND** records deterministic evidence and write order
- **AND** does not retry AgentRunner, requeue tasks, mutate runner queues, mutate leases, or call LangGraph.

#### Scenario: Duplicate retry outcome mutation is idempotent
- **GIVEN** the retry outcome mutation event already exists for the idempotency key
- **WHEN** retry outcome mutation execution is requested again
- **THEN** AgentHub returns `already_applied`
- **AND** does not write a duplicate event or outbox entry.

#### Scenario: Non-ready retry outcome dry-run blocks execution
- **GIVEN** the retry outcome mutation dry-run is not `ready`
- **WHEN** retry outcome mutation execution is requested
- **THEN** AgentHub rejects the request with a blocked execution error.
