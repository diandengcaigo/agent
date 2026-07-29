## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Post-Execution Verify Gate

AgentHub SHALL provide a read-only checkpoint restore runtime resume runner lifecycle recovery retry post-execution verification gate after retry execution adapter evidence exists.

#### Scenario: Retry execution evidence verifies ready
- **GIVEN** lifecycle recovery retry execution adapter has appended retry execution started audit evidence
- **AND** the retry execution replay outbox exists
- **AND** the retry run id maps to an agent run row with matching conversation, agent, and trigger message lineage
- **WHEN** retry post-execution verification is requested
- **THEN** AgentHub returns `ready`
- **AND** reports the retry execution audit event id, outbox id, retry run id, agent run status, and graph projection status
- **AND** does not call AgentRunner, requeue tasks, mutate runner queues, mutate leases, call LangGraph, or append events.

#### Scenario: Missing retry run row blocks verification
- **GIVEN** retry execution started evidence exists
- **AND** no `agent_runs` row exists for the recorded retry run id
- **WHEN** retry post-execution verification is requested
- **THEN** AgentHub returns `blocked`
- **AND** includes a failed retry agent run row check.

#### Scenario: Graph projection reports retry post-execution verification state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** graph projection reports lifecycle recovery retry post-execution verification `ready` only after retry execution adapter evidence includes an audit event id, retry run id, and replay outbox
- **AND** otherwise reports `blocked`.
