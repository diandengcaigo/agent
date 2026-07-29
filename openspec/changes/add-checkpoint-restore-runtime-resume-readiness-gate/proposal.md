# Add Checkpoint Restore Runtime Resume Readiness Gate

## Why

Checkpoint restore post-adapter verification can prove that applied restore evidence is coherent, but that still must not imply runner resume. The next minimum useful boundary is a read-only gate that tells operators whether the restored projection is eligible to enter a future runtime resume flow while every execution side effect remains forbidden.

## What Changes

- Add a checkpoint restore runtime resume readiness contract after post-adapter verification.
- Add a read-only service and GET API that verify post-adapter readiness, restored projection version/cursor, executed resume approval, active task leases, active worker leases, and runtime side-effect prohibitions.
- Project the readiness status into `/agentops/graphs` and the graph runtime snapshot.
- Keep this gate read-only: it reports `blocked` on missing evidence or active leases and does not dispatch AgentRunner, mutate queues/tasks/leases, or call LangGraph.

## Out Of Scope

- No AgentRunner dispatch or runner state mutation.
- No queue, lease, or task status mutation.
- No LangGraph adapter execution.
- No automatic lease release or repair.
- No new database table or dependency.
