# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Plan Gate

## Why

Lifecycle completion verification proves a runner run reached a terminal state and left output or recovery evidence. AgentHub needs a read-only plan gate that turns that terminal evidence into either a success archival plan or a manual recovery plan before any retry or recovery mutation exists.

## What Changes

- Add a checkpoint restore runtime resume runner lifecycle recovery plan DTO.
- Add a GET API that derives archive or manual recovery plan steps without writing state.
- For successful terminal runs, return an archive evidence plan.
- For failed, aborted, or cancelled terminal runs, return a manual recovery plan that requires human approval before retry.
- Project lifecycle recovery plan ready/blocked status into `/agentops/graphs`.

## Impact

- No database schema change.
- No new runtime dependency.
- No AgentRunner retry, queue enqueue, lease mutation, project event write, outbox write, or LangGraph execution.
- Adds route/service/schema tests and roadmap evidence.
