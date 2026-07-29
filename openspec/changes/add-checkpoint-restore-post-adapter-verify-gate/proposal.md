# Add Checkpoint Restore Post-Adapter Verify Gate

## Why

The checkpoint restore adapter can now record durable projection restore evidence, but the chain needs one more read-only gate before any future runtime resume is considered. Operators must be able to verify that the applied recovery decision, audit event, project replay outbox, restored projection, and runtime side-effect prohibitions still agree after the adapter writes.

## What Changes

- Add a checkpoint restore post-adapter verification contract after checkpoint restore adapter execution.
- Add a read-only service and GET API that verify the applied decision, audit event, outbox row, restored projection consistency, and forbidden runtime actions.
- Project the verification status into `/agentops/graphs` and the graph runtime snapshot.
- Keep this gate read-only: it reports `blocked` on evidence drift and does not repair, dispatch, enqueue runner work, mutate queues/tasks/leases, or call LangGraph.

## Out Of Scope

- No AgentRunner dispatch or runner state mutation.
- No queue, lease, or task status mutation.
- No LangGraph adapter execution.
- No automatic repair of missing or inconsistent evidence.
- No new database table or dependency.
