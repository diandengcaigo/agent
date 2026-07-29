## ADDED Requirements

### Requirement: Manual Nuwa drafts SHALL have global review storage

`/agents/new` manual drafts MUST be able to create a global review fact without requiring a project id and without creating, assigning, queueing, or running an agent.

#### Scenario: User requests review for a manual draft
- **WHEN** a user requests review for an `AgentConfigDraft` produced by `/agents/new`
- **THEN** the system stores a `source='user_create_agent'` global draft review record
- **AND** writes global audit evidence with `projectId=null`
- **AND** returns the review status and fit scoring projection
- **AND** does not call the agent creation API.

#### Scenario: User repeats the same review request
- **WHEN** the same requester submits the same manual draft review request again
- **THEN** the system returns the existing review record
- **AND** does not write duplicate review storage or audit evidence.
