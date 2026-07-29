## ADDED Requirements

### Requirement: Checkpoint Restore Post-Adapter Verification Gate

The system SHALL expose a read-only checkpoint restore post-adapter verification gate after checkpoint restore adapter evidence has been applied.

#### Scenario: Checkpoint restore post-adapter verification is ready

- **WHEN** checkpoint restore adapter evidence has been applied
- **AND** the applied recovery decision, audit event, project replay outbox, and restored projection are present
- **AND** the restored projection version and event cursor match between decision and audit payloads
- **AND** the audit evidence keeps AgentRunner dispatch, queue mutation, task mutation, lease release, and LangGraph execution forbidden
- **THEN** the verification SHALL return `ready`
- **AND** it SHALL expose the applied decision id, audit event id, outbox id, idempotency key, restored projection, check results, and forbidden runtime actions.

#### Scenario: Checkpoint restore post-adapter verification is blocked before adapter execution

- **WHEN** no checkpoint restore applied decision exists for the project and approval
- **THEN** the verification SHALL return `blocked`
- **AND** it SHALL report missing decision, audit event, outbox, restored projection, and runtime prohibition evidence
- **AND** it SHALL NOT write recovery decisions, audit events, outbox rows, runner state, or task state.

#### Scenario: Checkpoint restore post-adapter verification detects missing replay outbox

- **WHEN** the checkpoint restore applied decision and audit event exist
- **BUT** no project replay outbox exists for the audit event
- **THEN** the verification SHALL return `blocked`
- **AND** it SHALL identify the missing outbox check
- **AND** it SHALL NOT attempt automatic repair.

#### Scenario: Checkpoint restore post-adapter verification detects projection drift

- **WHEN** the decision and audit event restored projections disagree on project version or event cursor
- **THEN** the verification SHALL return `blocked`
- **AND** it SHALL identify restored projection consistency as failed
- **AND** it SHALL NOT dispatch AgentRunner, mutate queues, mutate tasks, release leases, or invoke LangGraph.
