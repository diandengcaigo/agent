## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Readiness Gate

The system SHALL expose a read-only checkpoint restore runtime resume readiness gate after checkpoint restore post-adapter verification is ready.

#### Scenario: Runtime resume readiness is ready

- **WHEN** checkpoint restore post-adapter verification is `ready`
- **AND** the restored projection includes a project version and event cursor
- **AND** the source resume approval is `EXECUTED`
- **AND** no active task lease or active worker lease exists for the project
- **AND** AgentRunner dispatch and LangGraph adapter execution remain forbidden
- **THEN** the readiness gate SHALL return `ready`
- **AND** it SHALL expose the verification id, checkpoint restore decision id, checkpoint id, approval id and status, restored projection, active lease ids, readiness checks, and forbidden runtime actions.

#### Scenario: Runtime resume readiness is blocked before post-adapter verification

- **WHEN** checkpoint restore post-adapter verification is missing or blocked
- **THEN** the readiness gate SHALL return `blocked`
- **AND** it SHALL NOT write recovery decisions, audit events, outbox rows, runner state, or task state.

#### Scenario: Runtime resume readiness detects active task lease

- **WHEN** restored projection evidence is ready
- **BUT** a project task still has an active lease
- **THEN** the readiness gate SHALL return `blocked`
- **AND** it SHALL identify the active task lease ids
- **AND** it SHALL NOT release the lease automatically.

#### Scenario: Runtime resume readiness detects active worker lease

- **WHEN** restored projection evidence is ready
- **BUT** a worker lease for the project is still active
- **THEN** the readiness gate SHALL return `blocked`
- **AND** it SHALL identify the active worker lease ids
- **AND** it SHALL NOT release the lease, dispatch AgentRunner, mutate queues, mutate tasks, or invoke LangGraph.
