# Add Checkpoint Restore Runtime Resume Execution Gate

## Why

The checkpoint restore runtime resume chain now records planned runtime resume evidence and verifies that audit/outbox/projection evidence is complete. The next safe step is not to dispatch AgentRunner. It is a read-only execution gate that proves the planned evidence is complete enough for a future, separately approved runtime resume boundary.

## What Changes

- Add a checkpoint restore runtime resume execution gate DTO.
- Add a GET API that derives the gate from post-mutation verification evidence.
- Project the gate status into `/agentops/graphs` snapshot and graph cards.
- Keep AgentRunner dispatch, queue/task/lease mutation, and LangGraph execution forbidden.

## Impact

- No new database table.
- No new runtime dependency.
- No runner dispatch or queue mutation.
- Adds route/service/schema tests and roadmap evidence.
