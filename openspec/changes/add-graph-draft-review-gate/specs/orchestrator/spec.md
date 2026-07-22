## ADDED Requirements

### Requirement: Graph Draft Review Gate SHALL bind saved drafts to human approvals

AgentHub SHALL create a human review gate for a saved graph draft before enabling runtime compile or execution.

#### Scenario: Review is requested for the latest saved draft
- **WHEN** an operator requests graph draft review for a project without selecting a draft event
- **THEN** AgentHub SHALL select the latest `graph.draft.saved` event for that project
- **AND** SHALL create or return a `project_approvals` row whose request references that saved draft event.

#### Scenario: Review request is visible in the graph gate
- **WHEN** graph draft review approvals exist for a project
- **THEN** the graph gate snapshot SHALL expose review count, latest approval id, and latest approval status.

#### Scenario: Review request records project event evidence
- **WHEN** a graph draft review approval is created
- **THEN** AgentHub SHALL append a `graph.draft.review_requested` project event
- **AND** SHALL include the approval id, graph draft event id, graph id, graph version, reason, and actor.

#### Scenario: Review gate does not execute graph nodes
- **WHEN** graph draft review is requested
- **THEN** AgentHub SHALL NOT compile graph runtime plans, call LangGraph, replace AgentRunner dispatch, retry nodes, resume checkpoints, or run remote workers.

#### Scenario: Missing saved draft is rejected
- **WHEN** no saved graph draft exists for the requested project
- **THEN** AgentHub SHALL reject the review request
- **AND** SHALL NOT create approval or project event records.
