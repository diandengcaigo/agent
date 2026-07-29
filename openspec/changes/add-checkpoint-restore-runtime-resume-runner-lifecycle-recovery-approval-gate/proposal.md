# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Approval Gate

## Why

Lifecycle recovery planning can identify failed, aborted, or cancelled runner runs that require manual recovery. AgentHub needs a separate human approval gate before any retry or recovery follow-up can be considered, so the plan is not mistaken for permission to execute recovery.

## What Changes

- Add a checkpoint restore runtime resume runner lifecycle recovery approval record DTO.
- Add a POST API that creates or reuses a high-risk project approval for ready `manual_recovery` plans.
- Project recovery approval requested/approved/blocked status into `/agentops/graphs`.
- Keep the approval gate separate from runner retry, queue mutation, lease mutation, project event write, outbox write, and LangGraph execution.

## Impact

- No database schema change.
- No new runtime dependency.
- One `project_approvals` write is allowed only for the human approval request.
- No AgentRunner retry, requeue, queue enqueue, lease mutation, project event write, outbox write, or LangGraph execution.
