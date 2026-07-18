# Spec: frontend

## ADDED Requirements

### Requirement: New roadmap surfaces SHALL be UI-first

Each new roadmap capability SHALL first provide a page skeleton or entry point with loading, empty, error, permission, and mock states before backend behavior is connected.

#### Scenario: Task board mock surface
- **WHEN** WP1 starts
- **THEN** `/projects/[id]/tasks` can be opened with mock task data and demonstrate the planned state flow.

### Requirement: Task board UI SHALL be evidence-oriented

The project task board SHALL show task status, assignee, run state, blockers, review state, artifact evidence, and the next action needed.

#### Scenario: User inspects a task card
- **WHEN** a task has a run, blocker, review request, or artifact
- **THEN** the card or detail drawer shows that evidence without requiring the user to inspect raw database rows.

### Requirement: UI actions SHALL reflect contract and policy state

The UI SHALL show unavailable, blocked, pending approval, retryable, and version-conflict states based on typed API and policy responses.

#### Scenario: Policy denial
- **WHEN** an action is denied by policy
- **THEN** the UI shows the denial reason and does not optimistically mark the action as complete.

### Requirement: Runtime dependencies SHALL be gated by reuse decisions

New frontend runtime dependencies for state machines, graph views, data fetching, mocking, and E2E validation SHALL have a reuse ADR before being added.

#### Scenario: React Flow is proposed
- **WHEN** a graph UI dependency is proposed
- **THEN** the ADR records why it is reused, where the adapter boundary lives, and how the UI degrades if it is disabled.
