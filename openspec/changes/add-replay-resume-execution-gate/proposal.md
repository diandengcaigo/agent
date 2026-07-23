# Add Replay Resume Execution Gate

## Why

Replay resume now has preview, approval, execution candidate, dry-run, and second human approval evidence. The remaining gap is an explicit execution gate that proves only an APPROVED resume approval may enter a constrained resume path.

## What Changes

- Add a replay resume execution gate DTO derived from existing approvals and dry-run evidence.
- Add a read-only service/API projection for approved resume approvals.
- Surface the execution gate state on the graph runtime page and roadmap.
- Keep this gate free of checkpoint restore, runner dispatch, queue mutation, node retry, lease release, and recovery writes.

## Non-Goals

- No LangGraph adapter.
- No AgentRunner dispatch replacement.
- No checkpoint restore or real resume mutation.
- No new database table.
- No BullMQ/Redis/remote runner dependency.
