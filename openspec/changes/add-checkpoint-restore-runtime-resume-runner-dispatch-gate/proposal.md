# Add Checkpoint Restore Runtime Resume Runner Dispatch Gate

## Why

Post-dispatch verification proves the dispatch intent evidence is complete, but an AgentRunner call still requires concrete runtime inputs: agent, conversation, trigger message, and workspace. The next safe step is a gate that prepares and validates those inputs before any future mutation can call `AgentRunner.run()`.

## What Changes

- Add a checkpoint restore runtime resume runner dispatch gate DTO.
- Add a GET API that derives candidate `AgentRunner.run` arguments without executing them.
- Project runner dispatch gate ready/blocked status into `/agentops/graphs`.
- Keep AgentRunner calls, BullMQ/native queue enqueues, task/worker lease mutation, and LangGraph execution forbidden.

## Impact

- No database schema change.
- No new runtime dependency.
- No AgentRunner call and no queue/lease mutation.
- Adds route/service/schema tests and roadmap evidence.
