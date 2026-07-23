# orchestrator Spec Delta

## ADDED Requirements

### Requirement: Replay Resume Execution Gate

AgentHub SHALL expose a read-only replay resume execution gate that only becomes ready for an APPROVED `checkpoint_replay_resume_approval`.

#### Scenario: Approved resume approval enters the execution gate

- **GIVEN** a project has a ready replay dry-run
- **AND** a `checkpoint_replay_resume_approval` exists for that dry-run
- **AND** the approval status is `APPROVED`
- **WHEN** the operator reads the replay resume execution gate
- **THEN** the gate status is `ready`
- **AND** the gate includes the resume approval id, expected approval version, checkpoint id, dry-run id, candidate id, allowed actions, forbidden runtime actions, and evidence
- **AND** the system does not restore checkpoint state, write recovery decisions, dispatch runners, release leases, retry nodes, mutate queues, mutate tasks, or call LangGraph

#### Scenario: Non-approved resume approval is blocked

- **GIVEN** a project has a replay resume approval that is not `APPROVED`
- **WHEN** the operator reads the replay resume execution gate
- **THEN** the gate status is `blocked`
- **AND** the gate explains that the resume approval is not approved
- **AND** no project event, checkpoint, recovery decision, or runner state is mutated
