## ADDED Requirements

### Requirement: Project Agent Gap Drafts SHALL expose deterministic fit scoring

AgentHub SHALL score project queue-gap draft candidates before allowing reviewed draft generation.

#### Scenario: Queue gap has strong task-to-draft alignment
- **WHEN** a ready queue task maps cleanly to a bounded draft capability set and required local tools
- **THEN** the returned queue-gap draft SHALL include a fit score and fit reasons
- **AND** the fit band SHALL be `ready` or `review`.

#### Scenario: Queue gap is too weak or underspecified
- **WHEN** task evidence is too thin or the draft misses core local implementation tooling
- **THEN** the queue-gap draft SHALL be returned with `fitBand=blocked`
- **AND** the fit reasons SHALL explain why it is blocked.

### Requirement: Blocked Queue Gap Drafts SHALL NOT generate reviewed proposals

AgentHub SHALL reject low-fit queue-gap candidates before any reviewed draft proposal is emitted.

#### Scenario: Operator submits a blocked queue-gap candidate
- **WHEN** `POST /api/projects/[id]/agent-gaps/proposals` receives a queue-gap draft whose current fit band is `blocked`
- **THEN** AgentHub SHALL reject the request
- **AND** SHALL NOT create, assign, or execute an agent.
