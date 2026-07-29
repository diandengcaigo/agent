## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Mutation Adapter Gate

AgentHub SHALL provide a controlled checkpoint restore runtime resume runner lifecycle recovery retry mutation adapter gate after retry mutation dry-run.

#### Scenario: Ready dry-run records retry intent
- **GIVEN** lifecycle recovery retry mutation dry-run is `ready`
- **AND** the request includes the matching retry mutation idempotency key
- **AND** the operator confirms retry intent
- **WHEN** lifecycle recovery retry mutation is requested
- **THEN** AgentHub writes one retry requested project event
- **AND** writes one replay outbox item for that event
- **AND** returns `executed`
- **AND** does not retry the runner, requeue tasks, mutate leases, mark approvals executed, or call LangGraph.

#### Scenario: Duplicate retry mutation remains idempotent
- **GIVEN** a retry requested event already exists for the retry mutation idempotency key
- **WHEN** lifecycle recovery retry mutation is requested again
- **THEN** AgentHub returns `already_applied`
- **AND** does not write another project event or outbox item.

#### Scenario: Graph projection reports retry mutation state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** graph projection reports lifecycle recovery retry mutation `executed` when the retry requested event exists for the derived idempotency key
- **AND** reports `ready` only when dry-run is ready and no event exists
- **AND** otherwise reports `blocked`.
