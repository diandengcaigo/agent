## ADDED Requirements

### Requirement: Queue-gap drafts must support a human review gate

Project-scoped Nuwa queue-gap drafts MUST support a structured human review request before a real agent can be created from the proposal.

#### Scenario: Request review for a reviewed queue-gap proposal

- **WHEN** a queue-gap candidate has already passed the proposal gate and is not fit-blocked
- **THEN** `POST /api/projects/[id]/agent-gaps/reviews` creates or reuses a `project_approval` record with kind `agent_gap_review`
- **AND** the system appends an `agent_gap.review_requested` project event
- **AND** the response returns a structured review record with approval id, status, version, requester, and proposed agent name

#### Scenario: Project capability gaps project review status

- **WHEN** `GET /api/projects/[id]/agent-gaps` returns queue-gap draft candidates
- **THEN** each draft MAY include the latest review approval id and approval status for the same `agentGapId`
- **AND** the UI can show whether a draft is still waiting for human review, has been approved, or has been rejected

#### Scenario: Block invalid review requests

- **WHEN** a request targets a missing gap, a fit-blocked gap, or a gap that has not passed the proposal gate
- **THEN** the review request is rejected
- **AND** the system does not create a new `project_approval`
- **AND** no `agent_gap.review_requested` event is written
