# Frontend

## Purpose

Defines client state, event application, and major UI boundaries. Detailed frontend notes live in `specs/09-frontend-architecture.md`.
## Requirements
### Requirement: Frontend SHALL consume server APIs and SSE

The frontend MUST use REST routes and SSE stream events; it SHALL not import or call LLM SDKs directly.

#### Scenario: User sends a message
- **WHEN** the UI posts to the messages API
- **THEN** server-side AgentRunner invokes the adapter
- **AND** UI updates arrive through SSE events.

### Requirement: Store reducers SHALL apply StreamEvent deterministically

Zustand reducers MUST update conversation, message, artifact, pending write, pending bash command, dispatch, and usage state from `StreamEvent` payloads.

#### Scenario: `part.delta` arrives
- **WHEN** the event references an existing part
- **THEN** the store appends content to that part without reordering other parts.

#### Scenario: A failed run leaves an open tool call
- **WHEN** `run.end` arrives with `status='failed'` or `status='aborted'`
- **THEN** the store marks streaming messages from that run as terminal
- **AND** appends local error `tool_result` parts for any unmatched `tool_use` call ids.

### Requirement: Artifact preview SHALL be separate from chat rendering

The UI MUST render artifact previews in a dedicated panel and render chat artifact references as cards or links.

#### Scenario: User clicks artifact ref
- **WHEN** an `artifact_ref` part is selected
- **THEN** the preview panel opens the referenced artifact.

### Requirement: Project audit SHALL support snapshot plus replay

The project audit surface MUST be able to render persisted project events from an initial snapshot and then merge replayed increments without duplicating ordinals.

#### Scenario: Live project events arrive
- **WHEN** the audit surface receives a later event for the same project
- **THEN** it appends the new event once
- **AND** duplicate ordinals are ignored on reconnect.

### Requirement: Project audit SHALL expose outbox recovery state

The project audit surface MUST show pending and failed outbox rows so operators can see whether event delivery is caught up.

#### Scenario: Outbox exists
- **WHEN** the project has queued outbox items
- **THEN** the audit page renders their status, event ordinal, and payload summary
- **AND** users can distinguish stored truth from delivery backlog.

### Requirement: Recovery center SHALL show checkpoints and recovery actions

The project recovery surface MUST render checkpoint history, recovery decisions, and action buttons for lease recovery and task requeueing.

#### Scenario: Recovery page loads
- **WHEN** the user opens `/projects/[projectId]/recovery`
- **THEN** the page shows the current recovery snapshot
- **AND** it exposes the latest checkpoints and recovery decisions in a readable history view.

### Requirement: Preview URLs SHALL be one-click actions

For `web_app` artifacts and ready deployment status parts, the UI MUST provide open and copy actions for the preview URL. Deployment cards SHOULD distinguish local previews from externally published static deployments.

#### Scenario: Deployment card is ready
- **WHEN** a `deploy_status` part has `status='ready'`
- **THEN** the chat renders a deployment card with open and copy controls.

#### Scenario: Deployment card has external publish metadata
- **WHEN** a `deploy_status` part has `deploymentType='external_static'`
- **THEN** the card labels it as an external static publish
- **AND** shows the local preview fallback when available.

### Requirement: Workspace motion SHALL be client-only and respect reduced motion

The refreshed workspace shell MAY animate entry and surface emphasis, but the motion layer MUST run only on the client and MUST not execute when reduced motion is requested.

#### Scenario: Workspace shell enters
- **WHEN** the main workspace mounts in the browser
- **THEN** the shell may animate its entry and subtle background drift
- **AND** the animation must be skipped when the user prefers reduced motion.

#### Scenario: Active tab changes
- **WHEN** the user switches between chat tabs or panel states
- **THEN** the selected surface emphasis may be animated
- **AND** the animation must be scoped to the workspace component tree.

### Requirement: Agent builder SHALL expose adapter-specific fields

Create/edit agent UI MUST show provider, model, tool, key, and base URL fields according to selected adapter semantics.

#### Scenario: User selects Codex adapter
- **WHEN** `adapterKind='codex'`
- **THEN** provider and AgentHub tool checkboxes are hidden
- **AND** Base URL copy says it must support Codex/Responses.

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
