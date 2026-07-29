## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Post-Mutation Verify Gate

The system SHALL expose a read-only checkpoint restore runtime resume post-mutation verification gate after runtime resume planned evidence is recorded.

#### Scenario: Runtime resume planned evidence verifies

- **WHEN** a matching `checkpoint.restore.runtime_resume.planned` audit event exists
- **AND** a replay outbox row exists for that event
- **AND** the planned payload contains dry-run id, execution plan id, checkpoint restore decision id, resume approval id, checkpoint id, and idempotency key
- **AND** graph projection reports runtime resume planned evidence as executed
- **THEN** verification SHALL return `ready`
- **AND** runner dispatch, queue/task/lease mutation, and LangGraph execution SHALL remain forbidden.

#### Scenario: Runtime resume planned evidence verification blocks

- **WHEN** the planned audit event, replay outbox, required payload fields, or graph projection evidence is missing
- **THEN** verification SHALL return `blocked`
- **AND** it SHALL expose failed checks and blocked reasons
- **AND** it SHALL NOT write repair events, outbox rows, recovery decisions, runner state, queue state, task state, lease state, or LangGraph state.

#### Scenario: Runtime resume verification is read-only

- **WHEN** verification is requested
- **THEN** the service SHALL only read existing durable evidence
- **AND** it SHALL NOT dispatch AgentRunner or invoke LangGraph.
