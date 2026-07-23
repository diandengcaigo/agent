# Add Runtime Plan Compile Gate

## Why

Graph drafts can be saved and bound to human review approvals, but AgentHub still needs a pre-runtime compile gate before any node execution. This gate should prove that an approved saved draft can be converted into a deterministic, auditable plan shape without invoking LangGraph, AgentRunner dispatch, queues, retries, or remote runners.

## What Changes

- Add runtime plan compile contracts.
- Extend Graph Runtime Gate snapshot with derived compile readiness and issue counts.
- Add `GET /api/agentops/graphs/compile` to return a read-only compile result for an approved saved draft.
- Reuse `project_approvals` for the approval gate and `project_events` only as saved draft evidence.
- Add compile readiness display to `/agentops/graphs`.

## Out Of Scope

- New `graph_runs`, `graph_run_nodes`, or runtime tables.
- New compile events or compile persistence.
- LangGraph adapter wiring.
- AgentRunner dispatch replacement.
- Node execution, retry, resume, compensation, or checkpoint replay.
- BullMQ, Redis, remote runner fleet, or React Flow editing.
