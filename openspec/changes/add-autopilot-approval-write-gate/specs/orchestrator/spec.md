## ADDED Requirements

### Requirement: Autopilot approval write gate SHALL create pending approvals only

AgentHub SHALL allow eligible Autopilot action candidates to be persisted as pending project approvals without executing the underlying recovery action.

#### Scenario: Candidate requires human approval
- **WHEN** an Autopilot action candidate has `requires_human_approval`, a project id, and a project recovery write side effect
- **THEN** AgentHub can create a `REQUESTED` project approval for that candidate
- **AND** the approval request records the candidate id, issue id, action, target endpoint, evidence, requester, and `approval_only_no_execution` policy.

#### Scenario: Candidate is submitted twice
- **WHEN** the same Autopilot candidate is submitted more than once
- **THEN** AgentHub returns the existing approval instead of creating a duplicate.

### Requirement: Autopilot approval write gate SHALL not execute recovery actions

Creating or approving an Autopilot approval SHALL NOT release leases, requeue tasks, retry runs, patch files, invoke tools, or mark the approval executed.

#### Scenario: Approval is created
- **WHEN** `POST /api/autopilot/approvals` succeeds
- **THEN** exactly a pending approval is created or returned
- **AND** no project recovery decision is created.

#### Scenario: Approval is later approved
- **WHEN** an operator approves the generated approval through existing approval flows
- **THEN** the approval status may become `APPROVED`
- **AND** recovery execution still requires a separate explicit operator action or future gated execution path.
