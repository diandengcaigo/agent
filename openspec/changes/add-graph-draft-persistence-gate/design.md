# Design

## Boundary

This gate persists graph drafts as evidence, not runtime state. The canonical facts remain Project, Task, Event, Approval, Checkpoint, and Artifact. A saved graph draft is an append-only `project_events` entry with type `graph.draft.saved`.

## Storage

Use existing project event infrastructure:

- `project_events.type = graph.draft.saved`
- `project_events.task_id = null`
- `payload.graphDraft` stores the projected graph draft
- `payload.graphVersion` increments from existing saved draft events for the project
- outbox fanout remains handled by `appendProjectEvent`

## API

`GET /api/agentops/graphs` keeps returning `{ graphRuntimeGate }`.

`POST /api/agentops/graphs` accepts `projectId`, `savedBy`, optional `reason`, and optional `idempotencyKey`, then returns `{ draft }`.

## UI

`/agentops/graphs` adds a manual "Save draft" action per graph card and displays saved draft count/latest saved timestamp.

## Future Work

Future gates may add named draft versions, compare/diff, approval binding, replay preview, and then narrowly-scoped execution. Those remain separate changes.
