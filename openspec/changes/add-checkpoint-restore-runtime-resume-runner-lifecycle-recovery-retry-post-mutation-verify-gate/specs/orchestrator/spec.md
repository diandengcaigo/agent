## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Post-Mutation Verify Gate

AgentHub SHALL provide a read-only checkpoint restore runtime resume runner lifecycle recovery retry post-mutation verification gate after retry mutation adapter execution.

#### Scenario: Retry intent evidence verifies ready
- **GIVEN** lifecycle recovery retry mutation adapter wrote a retry requested event
- **AND** a replay outbox item exists for that event
- **WHEN** lifecycle recovery retry post-mutation verification is requested
- **THEN** AgentHub returns `ready`
- **AND** verifies event type, outbox, payload completeness, graph projection execution, and forbidden runtime actions
- **AND** does not retry the runner, requeue tasks, mutate leases, write repair evidence, or call LangGraph.

#### Scenario: Missing retry intent evidence blocks verification
- **GIVEN** retry mutation evidence is missing or incomplete
- **WHEN** lifecycle recovery retry post-mutation verification is requested
- **THEN** AgentHub returns `blocked`
- **AND** reports failed checks
- **AND** does not create repair evidence or retry the runner.

#### Scenario: Graph projection reports retry post-mutation verification state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** graph projection reports lifecycle recovery retry post-mutation verification `ready` only after retry mutation is `executed`
- **AND** otherwise reports `blocked`.
