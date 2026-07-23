# orchestrator Spec Delta

## ADDED Requirements

### Requirement: Checkpoint Resume Execution Dry-Run Gate

AgentHub SHALL expose a non-mutating checkpoint resume execution dry-run before any checkpoint resume adapter writes runtime state.

#### Scenario: Ready write plan passes execution dry-run

- **GIVEN** a checkpoint resume write plan is ready
- **AND** no matching `checkpoint_resume` recovery decision already exists
- **WHEN** the operator reads the checkpoint resume execution dry-run
- **THEN** the dry-run status is `ready`
- **AND** it includes idempotency key, validation checks, simulated write impacts, and rollback prerequisites
- **AND** no recovery decision, project event, checkpoint, approval execution, runner dispatch, queue mutation, task mutation, or LangGraph call is performed

#### Scenario: Blocked write plan or duplicate decision blocks dry-run

- **GIVEN** the checkpoint resume write plan is blocked or an equivalent checkpoint resume decision already exists
- **WHEN** the operator reads the checkpoint resume execution dry-run
- **THEN** the dry-run status is `blocked`
- **AND** the blocked reason identifies the missing prerequisite or duplicate decision
- **AND** no project runtime state is mutated
