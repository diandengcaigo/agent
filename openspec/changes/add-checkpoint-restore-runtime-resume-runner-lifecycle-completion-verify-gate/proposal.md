# Add Checkpoint Restore Runtime Resume Runner Lifecycle Completion Verify Gate

## Why

Runner dispatch post-execution verification proves that `AgentRunner.run()` was started and recorded. The next boundary must prove the durable runner lifecycle reached a terminal state and left output or recovery evidence before any retry or recovery workflow is considered.

## What Changes

- Add a checkpoint restore runtime resume runner lifecycle completion verification DTO.
- Add a GET API that verifies terminal `agent_runs` state without writing state.
- Verify completed/finalized runs have output message or artifact evidence.
- Verify failed/aborted/cancelled runs expose manual recovery evidence and do not auto retry.
- Project lifecycle completion ready/blocked status into `/agentops/graphs`.

## Impact

- No database schema change.
- No new runtime dependency.
- No AgentRunner retry, queue enqueue, lease mutation, project event write, outbox write, or LangGraph execution.
- Adds route/service/schema tests and roadmap evidence.
