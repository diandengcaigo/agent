## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Outcome Approval Gate

AgentHub SHALL provide a checkpoint restore runtime resume runner lifecycle recovery retry outcome approval gate for failed retry outcome plans that require manual recovery review.

#### Scenario: Failed retry outcome requests approval
- **GIVEN** lifecycle recovery retry outcome plan is `ready`
- **AND** the plan kind is `manual_retry_recovery`
- **AND** `recoveryRequired` is `true`
- **WHEN** retry outcome approval is requested
- **THEN** AgentHub creates or reuses a high-risk project approval
- **AND** records retry outcome plan id, recommended action, retry lifecycle completion verification id, retry run id, requestedBy, reason, forbidden runtime actions, and no-retry execution policy.

#### Scenario: Successful retry outcome does not request approval
- **GIVEN** lifecycle recovery retry outcome plan is `ready`
- **AND** the plan kind is `archive_retry_success`
- **WHEN** retry outcome approval is requested
- **THEN** AgentHub rejects the request
- **AND** does not create a project approval.

#### Scenario: Graph projection reports retry outcome approval state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** archive-success retry outcome plans report approval state `none`
- **AND** manual retry recovery outcome plans report `requested`, `approved`, or `blocked` from the latest matching approval.

#### Scenario: Approval gate has no runtime side effects
- **WHEN** retry outcome approval is requested
- **THEN** AgentHub does not call AgentRunner
- **AND** does not append project events or outbox entries
- **AND** does not requeue tasks, mutate runner queues, mutate leases, or execute LangGraph.
