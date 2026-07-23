# Add Checkpoint Replay Preview Gate

## Why

Runtime plan compile is now a read-only check, but operators still need to understand what a checkpoint replay would touch before any real resume/recovery work is allowed. This gate previews the recovery path from an existing checkpoint, saved draft, and compile result without mutating project, runner, queue, or checkpoint state.

## What Changes

- Add checkpoint replay preview contracts.
- Extend Graph Runtime Gate snapshot with derived replay preview readiness and issue counts.
- Add `GET /api/agentops/graphs/replay` to return a read-only replay preview for a project/checkpoint.
- Reuse `project_checkpoints`, `project_events`, `project_approvals`, and the existing runtime plan compile DTO.
- Add replay preview status display to `/agentops/graphs`.

## Out Of Scope

- Checkpoint resume or restore.
- Mutating project tasks, approvals, runs, leases, queues, outbox, or runner state.
- New replay tables or persisted replay events.
- LangGraph adapter wiring, AgentRunner dispatch replacement, node retry, BullMQ/Redis, or remote runner execution.
