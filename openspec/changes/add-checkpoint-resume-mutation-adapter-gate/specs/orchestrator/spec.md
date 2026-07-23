# orchestrator Spec Delta

## ADDED Requirements

### Requirement: Checkpoint Resume Mutation Adapter Gate

AgentHub SHALL expose a gated checkpoint resume mutation adapter that records approved resume intent without restoring runtime execution.

#### Scenario: Ready dry-run executes minimal durable resume mutation

- **GIVEN** a checkpoint resume execution dry-run is ready
- **AND** the resume approval is still `APPROVED` at the expected version
- **WHEN** the operator executes the checkpoint resume mutation adapter
- **THEN** AgentHub inserts one `checkpoint_resume` recovery decision
- **AND** marks the resume approval `EXECUTED`
- **AND** appends audit evidence as a project event
- **AND** does not restore checkpoint state, dispatch runners, retry nodes, mutate queues, release leases, or call LangGraph

#### Scenario: Duplicate or stale execution is blocked

- **GIVEN** a matching `checkpoint_resume` decision already exists or the approval version is stale
- **WHEN** the operator executes the checkpoint resume mutation adapter
- **THEN** AgentHub does not create duplicate recovery decisions or duplicate audit events
- **AND** returns an explicit already-applied or version-conflict result
- **AND** does not mutate runner state
