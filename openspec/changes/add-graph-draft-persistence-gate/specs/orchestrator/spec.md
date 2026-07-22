## ADDED Requirements

### Requirement: Graph Draft Persistence Gate SHALL save drafts as append-only events

AgentHub SHALL persist reviewed graph drafts as project events before enabling graph execution.

#### Scenario: Current graph draft is saved
- **WHEN** an operator saves a graph draft for a project
- **THEN** AgentHub SHALL append a `graph.draft.saved` project event
- **AND** SHALL store the graph draft, graph version, reason, and actor in the event payload.

#### Scenario: Saved draft is visible in the graph gate
- **WHEN** saved graph draft events exist for a project
- **THEN** the graph gate snapshot SHALL expose saved draft count and latest saved timestamp.

#### Scenario: Persistence does not execute graph nodes
- **WHEN** a graph draft is saved
- **THEN** AgentHub SHALL NOT call LangGraph, AgentRunner dispatch, node retry, checkpoint resume, BullMQ, Redis, or remote runner execution paths.

#### Scenario: Unsupported project is rejected
- **WHEN** no graph draft can be derived for the requested project
- **THEN** AgentHub SHALL reject the save request
- **AND** SHALL NOT append a project event.
