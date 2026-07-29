# Add Checkpoint Resume Checkpoint Restore Adapter Gate

## Why

The graph replay chain can record and verify a checkpoint restore intent, but it still cannot cross the next boundary: turning verified restore intent into durable checkpoint/project projection restore evidence. Without this gate, operators can see that restore intent is consistent but cannot record the controlled checkpoint restore step.

## What Changes

- Add a checkpoint restore adapter gate after restore post-mutation verification.
- Add a controlled POST adapter that writes only recovery decision, audit event, and project replay outbox evidence.
- Keep AgentRunner dispatch, queue mutation, task mutation, lease release, node retry, LangGraph execution, remote runner execution, and desktop automation forbidden.
- Project the new gate into `/agentops/graphs` and the graph runtime snapshot.

## Out Of Scope

- No AgentRunner dispatch or runner state mutation.
- No queue, lease, or task status mutation.
- No LangGraph adapter execution.
- No new database table or dependency.
