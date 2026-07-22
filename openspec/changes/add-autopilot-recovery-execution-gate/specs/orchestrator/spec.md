## ADDED Requirements

### Requirement: Autopilot Recovery Execution Gate SHALL execute only approved recovery approvals

AgentHub SHALL provide a manual Autopilot recovery execution gate that executes only approved Autopilot project-recovery approvals.

#### Scenario: Approved requeue recovery is executed
- **WHEN** an approval has status `APPROVED`
- **AND** its request kind is `autopilot_recovery_action`
- **AND** its side effect is `project_recovery_write`
- **AND** its action is `requeue_failed_tasks`
- **AND** the caller provides the matching approval version
- **THEN** AgentHub SHALL call the existing project recovery service to requeue failed tasks
- **AND** SHALL mark the approval `EXECUTED`.

#### Scenario: Approved lease recovery is executed
- **WHEN** an approval has status `APPROVED`
- **AND** its request kind is `autopilot_recovery_action`
- **AND** its side effect is `project_recovery_write`
- **AND** its action is `release_expired_leases`
- **AND** the caller provides the matching approval version
- **THEN** AgentHub SHALL call the existing project recovery service to release expired leases
- **AND** SHALL mark the approval `EXECUTED`.

#### Scenario: Unsupported Autopilot action is blocked
- **WHEN** an approval action is `retry_run`, `manual_review`, `collect_evidence`, or another unsupported action
- **THEN** AgentHub SHALL reject execution
- **AND** SHALL NOT call a retry, patch, runner, or tool execution path.

#### Scenario: Non-approved approval is blocked
- **WHEN** an approval is `REQUESTED`, `REJECTED`, `EXECUTED`, `EXPIRED`, or `CANCELLED`
- **THEN** AgentHub SHALL reject execution
- **AND** SHALL NOT run project recovery writes.
