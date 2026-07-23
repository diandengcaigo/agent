## ADDED Requirements

### Requirement: Checkpoint Resume Restore Readiness Gate

AgentHub SHALL expose a read-only checkpoint resume restore readiness gate before any checkpoint restore or runner resume can execute.

#### Scenario: Ready restore prerequisites

- **GIVEN** a project has an executed checkpoint resume mutation
- **AND** post-mutation verification is ready
- **AND** the referenced checkpoint exists with a snapshot and event cursor
- **AND** the current event cursor has not regressed
- **AND** the current project version matches the checkpoint project version
- **AND** no active runner lease exists
- **WHEN** the operator requests restore readiness
- **THEN** the response SHALL be `ready`
- **AND** it SHALL include checkpoint, event cursor, project version, runner state, and pre-resume checkpoint checks
- **AND** it SHALL NOT mutate project state, runner state, queues, checkpoints, approvals, events, or recovery decisions

#### Scenario: Blocked restore prerequisites

- **GIVEN** any restore prerequisite is missing or inconsistent
- **WHEN** the operator requests restore readiness
- **THEN** the response SHALL be `blocked`
- **AND** it SHALL include blocked reasons and failed checks
- **AND** it SHALL NOT attempt checkpoint restore, AgentRunner dispatch, queue mutation, or LangGraph execution
