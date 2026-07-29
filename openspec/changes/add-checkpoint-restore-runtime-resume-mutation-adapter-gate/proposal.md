# Add Checkpoint Restore Runtime Resume Mutation Adapter Gate

## Why

The runtime resume dry-run proves that the future mutation is bounded, but operators still need a durable handoff record before any later runtime execution gate can be considered. The next smallest safe step is a mutation adapter that records planned runtime resume evidence only.

## What Changes

- Add a checkpoint restore runtime resume mutation result contract after runtime resume dry-run.
- Add a POST API and transactional service that write one planned audit event and one replay outbox row when dry-run is ready and the expected idempotency key matches.
- Project planned runtime resume evidence into `/agentops/graphs` as executed adapter state.
- Keep actual runtime execution gated: no AgentRunner dispatch, runner queue mutation, task/worker lease mutation, task retry, or LangGraph adapter execution.

## Out Of Scope

- No real AgentRunner dispatch.
- No runner queue, task, worker lease, or task status mutation.
- No LangGraph adapter execution.
- No recovery decision write.
- No new database table or dependency.
