# Add Checkpoint Restore Runtime Resume Post-Dispatch Verify Gate

## Why

Dispatch mutation now records an approved runtime resume dispatch intent, but the system still needs a final read-only checkpoint before any future runner dispatch gate. The next safe step is to verify that dispatch evidence is complete, replayable, projected, and still explicitly forbids runner, queue, lease, task, and LangGraph execution.

## What Changes

- Add a checkpoint restore runtime resume post-dispatch verification DTO.
- Add a GET API that verifies dispatch intent evidence without writes.
- Project post-dispatch verify ready/blocked status into `/agentops/graphs`.
- Keep AgentRunner dispatch, runner queue mutation, task/worker lease mutation, and LangGraph execution forbidden.

## Impact

- No database schema change.
- No new runtime dependency.
- No project event, outbox, approval, checkpoint, recovery decision, task, lease, queue, runner, or LangGraph mutation.
- Adds route/service/schema tests and roadmap evidence.
