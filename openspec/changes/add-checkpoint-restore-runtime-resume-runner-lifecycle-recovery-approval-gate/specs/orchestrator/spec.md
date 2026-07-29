## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Approval Gate

AgentHub MUST expose a human approval gate that creates or reuses a project approval for ready checkpoint restore runtime resume runner lifecycle manual recovery plans without executing recovery.

#### Scenario: Request approval for manual recovery plan

- **GIVEN** lifecycle recovery planning is ready
- **AND** `planKind` is `manual_recovery`
- **AND** `recoveryRequired` is true
- **WHEN** recovery approval is requested
- **THEN** the service creates or reuses a high-risk project approval
- **AND** the approval payload records the recovery plan id, lifecycle completion verification id, run id, execution policy, and forbidden runtime actions
- **AND** no AgentRunner retry, automatic requeue, queue mutation, lease mutation, project event write, outbox write, or LangGraph execution occurs

#### Scenario: Reuse existing approval for same recovery plan

- **GIVEN** a recovery approval already exists for the recovery plan
- **WHEN** recovery approval is requested again
- **THEN** the service returns the existing approval with `created: false`

#### Scenario: Block approval for archive plan

- **GIVEN** lifecycle recovery planning is ready
- **AND** `planKind` is `archive_success`
- **WHEN** recovery approval is requested
- **THEN** the service rejects the request with a blocked recovery plan error
- **AND** no new approval is created

#### Scenario: Project recovery approval status into graph snapshot

- **GIVEN** a manual recovery plan is ready
- **WHEN** `/agentops/graphs` snapshot is read
- **THEN** graph projection reports recovery approval as `none`, `requested`, or `approved`
- **AND** if the recovery plan is blocked, graph projection reports recovery approval as `blocked`
