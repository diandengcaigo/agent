# orchestrator Spec Delta

## ADDED Requirements

### Requirement: Checkpoint Resume Post-Mutation Verify Gate

AgentHub SHALL expose a read-only checkpoint resume post-mutation verification gate before runtime restore can be considered.

#### Scenario: Applied mutation verifies successfully

- **GIVEN** a `checkpoint_resume` recovery decision exists
- **AND** the referenced resume approval is `EXECUTED`
- **AND** the audit event and outbox record exist
- **WHEN** the operator reads the post-mutation verification
- **THEN** the verification status is `ready`
- **AND** it reports the linked decision, approval, audit event, outbox, and graph projection evidence
- **AND** it does not restore checkpoint state, dispatch runners, retry nodes, mutate queues, or call LangGraph

#### Scenario: Missing evidence blocks verification

- **GIVEN** the mutation evidence is missing or inconsistent
- **WHEN** the operator reads the post-mutation verification
- **THEN** the verification status is `blocked`
- **AND** the blocked reasons identify the missing or inconsistent evidence
- **AND** no repair write is performed
