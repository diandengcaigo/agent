# Add Replay Approval Gate

## Why

Checkpoint replay preview is currently read-only and can show whether a project checkpoint is safe to inspect for a future recovery path. The next gate must let an operator request human approval for that preview without restoring checkpoint state or mutating runner state.

## What Changes

- Add a replay approval record DTO backed by existing `project_approvals`.
- Add a service method that creates or reuses a human approval for a ready checkpoint replay preview.
- Add a POST API for requesting replay approval.
- Surface replay approval status on the Graph Runtime Gate page and update the roadmap status.

## Out Of Scope

- No checkpoint restore or resume.
- No AgentRunner dispatch, retry, lease release, or queue mutation.
- No new runtime table or graph execution adapter.
- No LangGraph execution integration.
