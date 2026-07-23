# orchestrator Spec Delta

## ADDED Requirements

### Requirement: Checkpoint Resume Decision Schema Gate

AgentHub SHALL expose a non-mutating schema gate proving that checkpoint resume can be represented as a recovery decision before any resume adapter writes state.

#### Scenario: Ready adapter spike and supported action pass the schema gate

- **GIVEN** a checkpoint resume adapter spike is ready
- **AND** recovery decision actions include `checkpoint_resume`
- **WHEN** the operator reads the checkpoint resume decision schema gate
- **THEN** the gate status is `ready`
- **AND** it includes the target table, action, expected approval version, checkpoint id, validation checks, and future write contract
- **AND** no recovery decision, project event, checkpoint, approval execution, runner dispatch, queue mutation, task mutation, or LangGraph call is performed

#### Scenario: Blocked adapter spike blocks the schema gate

- **GIVEN** the checkpoint resume adapter spike is blocked
- **WHEN** the operator reads the checkpoint resume decision schema gate
- **THEN** the gate status is `blocked`
- **AND** the blocked reason identifies the missing prerequisite
- **AND** no project runtime state is mutated
