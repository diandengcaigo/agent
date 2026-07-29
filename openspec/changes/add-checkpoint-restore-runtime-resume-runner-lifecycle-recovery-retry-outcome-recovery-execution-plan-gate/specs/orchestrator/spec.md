## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Outcome Recovery Execution Plan Gate

AgentHub SHALL provide a checkpoint restore runtime resume runner lifecycle recovery retry outcome recovery execution plan gate for approved manual retry recovery outcome plans.

#### Scenario: Approved manual retry recovery outcome becomes a ready execution plan
- **GIVEN** lifecycle recovery retry outcome plan is `ready`
- **AND** the plan kind is `manual_retry_recovery`
- **AND** `recoveryRequired` is `true`
- **AND** the latest matching retry outcome approval is `APPROVED`
- **WHEN** retry outcome recovery execution plan is requested
- **THEN** AgentHub returns a ready recovery execution plan
- **AND** records a deterministic retry outcome recovery execution idempotency key, planned recovery steps, write order, forbidden runtime actions, and no-retry execution policy.

#### Scenario: Approval gate blocks recovery execution planning
- **GIVEN** lifecycle recovery retry outcome plan is `ready`
- **AND** the plan kind is `archive_retry_success`
- **OR** the plan kind is `manual_retry_recovery` without an `APPROVED` retry outcome approval
- **WHEN** retry outcome recovery execution plan is requested
- **THEN** AgentHub returns a blocked plan
- **AND** does not create runtime side effects.

#### Scenario: Graph projection reports retry outcome recovery execution plan state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** archive-success retry outcome plans report recovery execution plan state `blocked`
- **AND** approved manual retry recovery outcome plans report `ready`.

#### Scenario: Recovery execution planning has no runtime side effects
- **WHEN** retry outcome recovery execution plan is requested
- **THEN** AgentHub does not call AgentRunner
- **AND** does not append project events or outbox entries
- **AND** does not requeue tasks, mutate runner queues, mutate leases, or execute LangGraph.
