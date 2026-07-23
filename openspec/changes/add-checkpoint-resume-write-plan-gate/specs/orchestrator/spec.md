# orchestrator Spec Delta

## ADDED Requirements

### Requirement: Checkpoint Resume Write Plan Gate

AgentHub SHALL expose a non-mutating checkpoint resume write plan before any checkpoint resume adapter writes runtime state.

#### Scenario: Ready schema gate produces a write plan

- **GIVEN** a checkpoint resume decision schema gate is ready
- **WHEN** the operator reads the checkpoint resume write plan gate
- **THEN** the plan status is `ready`
- **AND** it includes a deterministic idempotency key, target recovery decision row shape, approval execute sequence, validation checks, rollback prerequisites, and forbidden runtime actions
- **AND** no recovery decision, project event, checkpoint, approval execution, runner dispatch, queue mutation, task mutation, or LangGraph call is performed

#### Scenario: Blocked schema gate blocks the write plan

- **GIVEN** the checkpoint resume decision schema gate is blocked
- **WHEN** the operator reads the checkpoint resume write plan gate
- **THEN** the plan status is `blocked`
- **AND** the blocked reason identifies the missing prerequisite
- **AND** no project runtime state is mutated
