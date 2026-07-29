## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Execution Adapter Gate

AgentHub SHALL provide a controlled checkpoint restore runtime resume runner lifecycle recovery retry execution adapter after retry execution gate readiness.

#### Scenario: Ready retry execution gate starts a retry run
- **GIVEN** lifecycle recovery retry execution gate is `ready`
- **AND** source failed run context includes conversation, agent, and trigger message
- **AND** the request provides the deterministic retry execution started idempotency key
- **AND** `confirmRetryExecution` is `true`
- **WHEN** lifecycle recovery retry execution adapter is requested
- **THEN** AgentHub calls the runner executor once
- **AND** returns `executed` with the retry run id
- **AND** appends a retry execution started audit event and replay outbox evidence
- **AND** does not requeue tasks, mutate runner queues, mutate leases, call LangGraph, or call remote runner state directly.

#### Scenario: Duplicate retry execution request is idempotent
- **GIVEN** lifecycle recovery retry execution adapter has already executed for the same idempotency key
- **WHEN** the same execution request is repeated
- **THEN** AgentHub returns `already_applied`
- **AND** does not call the runner executor again
- **AND** does not append another outbox row.

#### Scenario: Graph projection reports retry execution adapter state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** graph projection reports lifecycle recovery retry execution adapter `executed` after retry execution started evidence exists
- **AND** reports `ready` only while the retry execution gate is ready but execution evidence is absent
- **AND** otherwise reports `blocked`.
