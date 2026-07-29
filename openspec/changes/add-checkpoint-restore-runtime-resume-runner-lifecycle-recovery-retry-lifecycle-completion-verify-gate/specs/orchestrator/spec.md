## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Lifecycle Completion Verify Gate

AgentHub SHALL provide a read-only checkpoint restore runtime resume runner lifecycle recovery retry lifecycle completion verification gate after retry post-execution verification is ready.

#### Scenario: Completed retry run verifies ready
- **GIVEN** lifecycle recovery retry post-execution verification is `ready`
- **AND** the recorded retry run row exists
- **AND** the retry run is terminal with `finishedAt`
- **AND** successful terminal retry output evidence exists
- **WHEN** retry lifecycle completion verification is requested
- **THEN** AgentHub returns `ready`
- **AND** reports retry run id, run status, finishedAt, output message count, artifact count, recoveryRequired, and graph projection status
- **AND** does not call AgentRunner, requeue tasks, mutate runner queues, mutate leases, call LangGraph, or append events.

#### Scenario: Non-terminal retry run blocks verification
- **GIVEN** lifecycle recovery retry post-execution verification is `ready`
- **AND** the recorded retry run row exists
- **AND** the retry run is not terminal
- **WHEN** retry lifecycle completion verification is requested
- **THEN** AgentHub returns `blocked`
- **AND** includes a failed retry terminal state check.

#### Scenario: Failed retry run requires recovery evidence
- **GIVEN** lifecycle recovery retry post-execution verification is `ready`
- **AND** the retry run is terminal failed, aborted, or cancelled
- **WHEN** retry lifecycle completion verification is requested
- **THEN** AgentHub returns `ready` only when retry run error evidence is present
- **AND** sets `recoveryRequired` to `true`.

#### Scenario: Graph projection reports retry lifecycle completion state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** graph projection reports lifecycle recovery retry lifecycle completion verification `ready` only after retry post-execution verification is ready and retry run lifecycle evidence is complete
- **AND** otherwise reports `blocked`.
