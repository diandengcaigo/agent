# Add Checkpoint Restore Runtime Resume Dry-Run Gate

## Why

The runtime resume execution plan can describe future runtime resume writes, but it is still only a plan. Before any mutation adapter records runtime resume intent, operators need a read-only dry-run that simulates the exact bounded writes, detects duplicate idempotency evidence, and proves runner dispatch, queues, leases, and LangGraph execution remain untouched.

## What Changes

- Add a checkpoint restore runtime resume dry-run contract after runtime resume execution plan.
- Add a read-only service and GET API that simulate expected audit/outbox writes, idempotency duplicate checks, and runtime side-effect guards.
- Project dry-run status into `/agentops/graphs` and the graph runtime snapshot.
- Keep this gate read-only: it does not append audit events, enqueue outbox rows, dispatch AgentRunner, mutate runner queues/tasks/leases, or call LangGraph.

## Out Of Scope

- No AgentRunner dispatch or runner queue mutation.
- No task or worker lease mutation.
- No LangGraph adapter execution.
- No audit event or outbox write.
- No new database table or dependency.
