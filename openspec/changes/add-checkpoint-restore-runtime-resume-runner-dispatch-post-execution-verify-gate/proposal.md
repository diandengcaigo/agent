# Add Checkpoint Restore Runtime Resume Runner Dispatch Post-Execution Verify Gate

## Why

Runner dispatch execution adapter can start `AgentRunner.run()` and record a run id. Before extending runner lifecycle handling, AgentHub needs a read-only verification gate that proves the execution-started evidence, replay outbox, graph projection, and initial `agent_runs` row agree.

## What Changes

- Add a checkpoint restore runtime resume runner dispatch post-execution verification DTO.
- Add a GET API that validates runner execution evidence without writing state.
- Verify the execution started audit event, project replay outbox, run id, `agent_runs` row, graph projection, and forbidden runtime actions.
- Project runner post-execution verification ready/blocked status into `/agentops/graphs`.

## Impact

- No database schema change.
- No new runtime dependency.
- No AgentRunner call, queue enqueue, lease mutation, or LangGraph execution.
- Adds route/service/schema tests and roadmap evidence.
