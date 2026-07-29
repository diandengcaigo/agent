# Add Checkpoint Restore Runtime Resume Dispatch Mutation Gate

## Why

Dispatch approval freezes the final human authorization boundary, but actual AgentRunner dispatch is still too risky to enable directly. The next safe step is a minimal mutation gate that records a dispatch-requested intent as audit and replay evidence while leaving runner, queue, lease, task, and LangGraph state untouched.

## What Changes

- Add a checkpoint restore runtime resume dispatch mutation result DTO.
- Add a POST API that writes dispatch intent only after dispatch approval is approved.
- Project dispatch mutation ready/executed/blocked status into `/agentops/graphs`.
- Keep AgentRunner dispatch, runner queue mutation, task/worker lease mutation, and LangGraph execution forbidden.

## Impact

- No new database table.
- No new runtime dependency.
- Writes one `project_events` row and one `project_event_outbox` row when approved and not already applied.
- Adds route/service/schema tests and roadmap evidence.
