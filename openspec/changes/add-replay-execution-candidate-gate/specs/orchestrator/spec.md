## ADDED Requirements

### Requirement: Replay execution candidate gate

The orchestrator control plane MUST expose approved checkpoint replay approvals as read-only execution candidates without resuming checkpoint execution.

#### Scenario: Approved replay approval becomes ready candidate

- **GIVEN** a project has an `APPROVED` `checkpoint_replay_approval`
- **WHEN** an operator reads the replay execution candidate
- **THEN** the system returns a ready candidate with approval id, checkpoint id, compile approval id, target action, and `executionPolicy = "candidate_only_no_execution"`
- **AND** the system does not restore checkpoint state, retry nodes, dispatch runners, release leases, mutate queues, or write recovery decisions

#### Scenario: Unapproved replay approval is blocked

- **GIVEN** a project has only unapproved replay approvals
- **WHEN** an operator reads the replay execution candidate
- **THEN** the system returns a blocked candidate with a clear blocked reason
- **AND** no project records or runner state are mutated
