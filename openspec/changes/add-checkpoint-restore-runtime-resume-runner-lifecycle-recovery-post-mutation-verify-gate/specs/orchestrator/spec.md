## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Post-Mutation Verify Gate

AgentHub SHALL provide a read-only checkpoint restore runtime resume runner lifecycle recovery post-mutation verification gate after recovery mutation adapter execution.

#### Scenario: Recorded recovery intent verifies ready
- **GIVEN** lifecycle recovery mutation dry-run is `ready`
- **AND** the matching recovery intent audit event exists
- **AND** replay outbox evidence exists for the event
- **AND** graph projection reports lifecycle recovery mutation `executed`
- **WHEN** lifecycle recovery post-mutation verification is requested
- **THEN** AgentHub returns `ready`
- **AND** reports the audit event and outbox identifiers
- **AND** does not retry the runner, requeue tasks, mutate leases, write repair events, or call LangGraph.

#### Scenario: Missing recovery intent evidence blocks verification
- **GIVEN** lifecycle recovery mutation dry-run is `ready`
- **AND** no matching recovery intent audit event exists
- **WHEN** lifecycle recovery post-mutation verification is requested
- **THEN** AgentHub returns `blocked`
- **AND** explains the missing evidence
- **AND** does not create replacement audit or outbox rows.

#### Scenario: Graph projection reports recovery verification state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** graph projection reports lifecycle recovery post-mutation verify `ready` only when recovery mutation evidence is executed
- **AND** otherwise reports `blocked`.
