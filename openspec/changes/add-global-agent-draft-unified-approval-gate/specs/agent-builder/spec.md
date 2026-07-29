## ADDED Requirements

### Requirement: Manual Nuwa draft creation SHALL require approved global review

The `/agents/new` manual Nuwa draft creation path MUST require an approved global draft review before saving a draft-derived agent. The gate MUST not auto-assign tasks, enqueue runs, or dispatch any runner.

#### Scenario: User tries to create before approval
- **WHEN** the `/agents/new` flow has no latest global draft review or the latest review is not `APPROVED`
- **THEN** the UI blocks creation
- **AND** if `POST /api/agents` receives a non-approved `draftReviewId`
- **THEN** the API rejects creation.

#### Scenario: User creates after approval
- **WHEN** a request to `POST /api/agents` includes an `APPROVED` global draft review id
- **THEN** the system creates the agent
- **AND** marks the review `EXECUTED` with the created agent id
- **AND** does not auto-assign the agent to a project task or dispatch a runner.
