# Design

## Boundary

This gate is intentionally read-only. It consumes the existing dispatch dry-run, the dispatch-requested project event, and the project replay outbox row. It does not repair missing evidence and does not dispatch AgentRunner.

## Verification Checks

- Dispatch requested audit event exists.
- Audit event type is `checkpoint.restore.runtime_resume.dispatch_requested`.
- Project replay outbox row exists for the dispatch event.
- Payload carries dispatch approval, dispatch dry-run, runtime execution plan, checkpoint restore decision, resume approval, checkpoint, dispatch idempotency key, kill switch, and intent-only execution policy.
- Graph projection reports dispatch mutation `executed`.
- AgentRunner dispatch, runner queue mutation, task/worker lease mutation, and LangGraph adapter execution remain forbidden.

## Projection

`/agentops/graphs` exposes ready/blocked counts and per-graph status fields. A graph is ready only when dispatch mutation is executed, the dispatch event exists, and its outbox row exists.

## Non-Goals

- No runner dispatch.
- No queue enqueue.
- No task or worker lease mutation.
- No LangGraph adapter call.
- No automatic repair of missing audit or outbox evidence.
