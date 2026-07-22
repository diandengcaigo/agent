# Design

## Boundary

This gate binds a saved graph draft to an explicit human review approval. It is still pre-runtime evidence. The canonical saved draft remains the `graph.draft.saved` project event; the human gate is a `project_approvals` row whose request payload references that event.

## Storage

Use existing approval and event infrastructure:

- `project_approvals.request.kind = graph_draft_review`
- `project_approvals.request.graphDraftEventId` references the saved draft event
- `project_approvals.request.graphId` and `graphVersion` identify the reviewed graph version
- `project_approvals.status` carries REQUESTED/APPROVED/REJECTED/etc.
- `project_events.type = graph.draft.review_requested` records the binding evidence

No new database table is introduced in this gate.

## API

`GET /api/agentops/graphs` keeps returning `{ graphRuntimeGate }` and now includes review projection fields.

`POST /api/agentops/graphs/reviews` accepts `projectId`, optional `sourceEventId`, `requestedBy`, optional `reason`, and optional `idempotencyKey`, then returns `{ review }`.

If `sourceEventId` is omitted, the latest saved draft for the project is selected.

The review-request event uses the selected saved draft event id as its deterministic idempotency key, so a caller-provided request key cannot accidentally bind a new approval to an unrelated existing event.

## UI

`/agentops/graphs` displays draft review counts/latest approval status per graph and adds "Request review" next to "Save draft". The action is disabled by server rejection when no saved draft exists.

## Future Work

Future gates may add approval decision UI on the same page, draft diff review, static DAG compile validation, and then single-node execution. Those remain separate changes.
