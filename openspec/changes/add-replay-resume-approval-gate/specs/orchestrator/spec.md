## ADDED Requirements

### Requirement: Replay resume approval gate

The orchestrator control plane MUST support a second human approval gate for ready checkpoint replay dry-runs without resuming checkpoint execution.

#### Scenario: Ready dry-run can request resume approval

- **GIVEN** a project has a ready replay dry-run
- **WHEN** an operator requests resume approval
- **THEN** the system creates or reuses a `project_approvals` record with `request.kind = "checkpoint_replay_resume_approval"`
- **AND** the request records dry-run id, candidate id, candidate approval id, checkpoint id, requestedBy, reason, and `executionPolicy = "resume_approval_only_no_execution"`
- **AND** the system does not restore checkpoint state, retry nodes, dispatch runners, release leases, mutate queues, update tasks, or write recovery decisions

#### Scenario: Blocked dry-run cannot request resume approval

- **GIVEN** a project replay dry-run is blocked
- **WHEN** an operator requests resume approval
- **THEN** no approval is created
- **AND** the response explains that resume approval requires a ready dry-run
