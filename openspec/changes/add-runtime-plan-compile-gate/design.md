# Design

## Boundary

This gate compiles a human-approved saved graph draft into a static derived DTO. The output is not persisted. It validates the saved draft's DAG shape, node/edge references, entry node, and human/checkpoint nodes, then returns a deterministic compile result for operator review.

## Storage

Use existing project event infrastructure:

- input draft: `project_events.type = graph.draft.saved`
- human approval: `project_approvals.request.kind = graph_draft_review` and `status = APPROVED`
- compile result: pure DTO derived from the saved draft and approved review
- result stores `approvalId`, `graphDraftEventId`, `graphId`, `graphVersion`, static checks, and read-only plan shape

No runtime table is introduced in this gate.

## API

`GET /api/agentops/graphs` keeps returning `{ graphRuntimeGate }` and now includes derived compile readiness fields.

`GET /api/agentops/graphs/compile` accepts `projectId` and optional `approvalId`, then returns `{ compile }`.

If `approvalId` is omitted, the latest approved graph draft review approval for the project is selected.

## UI

`/agentops/graphs` displays compile readiness and issue count per graph. It does not add a write action.

## Future Work

Future gates may add compile diff, named plan versions, checkpoint replay preview, and single-node execution. Those remain separate changes.
