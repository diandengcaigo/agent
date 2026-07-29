## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Outcome Plan Gate

AgentHub SHALL provide a read-only checkpoint restore runtime resume runner lifecycle recovery retry outcome plan gate after retry lifecycle completion verification is ready.

#### Scenario: Successful retry outcome produces archive plan
- **GIVEN** lifecycle recovery retry lifecycle completion verification is `ready`
- **AND** the retry lifecycle outcome is `complete` or `finalized`
- **WHEN** retry outcome planning is requested
- **THEN** AgentHub returns `ready`
- **AND** reports `planKind` as `archive_retry_success`
- **AND** reports `recommendedAction` as `archive_retry_success_evidence`
- **AND** includes archive plan steps for preserving retry output evidence, linking messages/artifacts, marking recovery complete, and keeping replay audit readable
- **AND** does not call AgentRunner, requeue tasks, mutate runner queues, mutate leases, call LangGraph, or append events.

#### Scenario: Failed retry outcome produces human-gated recovery plan
- **GIVEN** lifecycle recovery retry lifecycle completion verification is `ready`
- **AND** the retry lifecycle outcome is `failed`, `aborted`, or `cancelled`
- **WHEN** retry outcome planning is requested
- **THEN** AgentHub returns `ready`
- **AND** reports `planKind` as `manual_retry_recovery`
- **AND** reports `recommendedAction` as `open_manual_retry_recovery_review`
- **AND** includes recovery plan steps that require human approval before any additional retry
- **AND** does not automatically retry or requeue.

#### Scenario: Missing retry lifecycle completion blocks outcome planning
- **GIVEN** lifecycle recovery retry lifecycle completion verification is not `ready`
- **WHEN** retry outcome planning is requested
- **THEN** AgentHub returns `blocked`
- **AND** includes a failed retry lifecycle completion readiness check.

#### Scenario: Graph projection reports retry outcome plan state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** graph projection reports lifecycle recovery retry outcome plan `ready` only after retry lifecycle completion verification is ready and the terminal outcome can be classified
- **AND** otherwise reports `blocked`.
