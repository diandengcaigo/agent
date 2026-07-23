# orchestrator Spec Delta

## ADDED Requirements

### Requirement: Checkpoint Resume Adapter Spike

AgentHub SHALL expose a non-mutating checkpoint resume adapter spike derived from the replay resume execution gate.

#### Scenario: Ready resume execution gate produces an adapter spike

- **GIVEN** a replay resume execution gate is ready
- **WHEN** the operator reads the checkpoint resume adapter spike
- **THEN** the spike status is `ready`
- **AND** it identifies the project, checkpoint, resume approval, expected approval version, schema decision, audit plan, rollback plan, and runtime exclusions
- **AND** it does not restore checkpoints, write recovery decisions, mark approvals executed, dispatch runners, retry nodes, mutate queues, mutate tasks, or call LangGraph

#### Scenario: Missing or blocked resume execution gate blocks the adapter spike

- **GIVEN** no approved replay resume execution gate exists
- **WHEN** the operator reads the checkpoint resume adapter spike
- **THEN** the spike status is `blocked`
- **AND** the blocked reason explains which prerequisite is missing
- **AND** no project event, checkpoint, approval execution, recovery decision, or runner state is mutated
