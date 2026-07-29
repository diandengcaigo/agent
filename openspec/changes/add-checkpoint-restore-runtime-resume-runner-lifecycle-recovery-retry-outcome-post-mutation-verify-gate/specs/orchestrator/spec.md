## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Outcome Post-Mutation Verify Gate

AgentHub SHALL provide a read-only checkpoint restore runtime resume runner lifecycle recovery retry outcome post-mutation verification gate after retry outcome mutation adapter execution.

#### Scenario: Retry outcome evidence verifies ready
- **GIVEN** retry outcome mutation adapter wrote a retry outcome requested event
- **AND** a replay outbox item exists for that event
- **WHEN** retry outcome post-mutation verification is requested
- **THEN** AgentHub returns `ready`
- **AND** verifies event type, outbox, payload completeness, graph projection execution, and forbidden runtime actions
- **AND** does not retry AgentRunner, requeue tasks, mutate queues or leases, write repair evidence, or call LangGraph.

#### Scenario: Missing retry outcome evidence blocks verification
- **GIVEN** retry outcome evidence is missing or incomplete
- **WHEN** retry outcome post-mutation verification is requested
- **THEN** AgentHub returns `blocked`
- **AND** reports failed checks
- **AND** does not create repair evidence, retry the runner, or mutate queue or lease state.

#### Scenario: Graph projection reports retry outcome post-mutation verification state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** graph projection reports retry outcome post-mutation verification `ready` only after retry outcome mutation is `executed`
- **AND** otherwise reports `blocked`.
