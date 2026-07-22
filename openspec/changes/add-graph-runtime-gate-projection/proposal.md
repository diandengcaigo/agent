# Add Graph Runtime Gate Projection

## Why

The roadmap now points to Graph runtime as the next gated capability, but AgentHub should not jump directly into a new graph executor. Existing project tasks, dependencies, approvals, checkpoints, and recovery decisions already contain enough structure to expose a graph-shaped draft.

## What Changes

- Add a read-only Graph Runtime Gate projection.
- Add `GET /api/agentops/graphs`.
- Add `/agentops/graphs` as the operator-facing graph draft page.
- Reuse existing `projects`, `project_tasks`, `project_task_dependencies`, `project_approvals`, and `project_checkpoints`.
- Keep Graph runtime execution, LangGraph adapter wiring, node retry, automatic dispatch, and checkpoint resume out of scope.

## Out Of Scope

- New database tables.
- Real graph execution.
- Replacing AgentRunner or workflow services.
- BullMQ/Redis runtime requirements.
- LangGraph dependency adoption.
- Automatic retries, patching, node compensation, or remote runner dispatch.
