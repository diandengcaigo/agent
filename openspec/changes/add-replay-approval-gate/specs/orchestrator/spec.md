## ADDED Requirements

### Requirement: Replay approval gate

The orchestrator control plane MUST support a human approval gate for ready checkpoint replay previews without restoring checkpoint state or mutating runner state.

#### Scenario: Ready replay preview can request approval

- **GIVEN** a project has a ready checkpoint replay preview
- **WHEN** an operator requests replay approval
- **THEN** the system creates or reuses a `project_approvals` record with `request.kind = "checkpoint_replay_approval"`
- **AND** the request records the replay preview id, checkpoint id, compile approval id, requestedBy, reason, and `executionPolicy = "approval_only_no_execution"`
- **AND** the system does not restore checkpoint state, retry nodes, dispatch runners, release leases, or mutate queue state

#### Scenario: Blocked replay preview cannot request approval

- **GIVEN** a project checkpoint replay preview is blocked
- **WHEN** an operator requests replay approval
- **THEN** no approval is created
- **AND** the response explains that replay approval requires a ready preview
