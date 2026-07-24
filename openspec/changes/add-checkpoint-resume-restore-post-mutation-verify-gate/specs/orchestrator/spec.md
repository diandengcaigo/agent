## ADDED Requirements

### Requirement: Checkpoint Resume Restore Post-Mutation Verification

The system SHALL expose a read-only checkpoint resume restore post-mutation verification gate after restore intent has been recorded.

#### Scenario: Restore intent evidence is complete

- **WHEN** a restore intent decision, audit event, outbox row, and graph projection all match
- **THEN** the verification SHALL return `ready`
- **AND** it SHALL include evidence ids for the restore decision, source resume decision, audit event, outbox row, checkpoint, and approval
- **AND** it SHALL keep checkpoint restore, runner dispatch, LangGraph execution, and queue mutation forbidden

#### Scenario: Restore intent evidence is incomplete

- **WHEN** any required restore intent evidence is missing or inconsistent
- **THEN** the verification SHALL return `blocked`
- **AND** it SHALL list failed checks
- **AND** it SHALL NOT create repair events or mutate runtime state
