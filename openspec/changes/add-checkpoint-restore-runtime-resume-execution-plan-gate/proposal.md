# Add Checkpoint Restore Runtime Resume Execution Plan Gate

## Why

Runtime resume readiness can prove that restored projection evidence and runtime guards are coherent, but it still must not dispatch AgentRunner. Operators need a read-only execution plan that models the future runtime resume sequence, deterministic idempotency key, rollback prerequisites, and human confirmation points before any mutation or dry-run gate is allowed.

## What Changes

- Add a checkpoint restore runtime resume execution plan contract after runtime resume readiness.
- Add a read-only service and GET API that derive future touched domains, write order, idempotency key, rollback prerequisites, human confirmation points, and validation checks.
- Project the plan status into `/agentops/graphs` and the graph runtime snapshot.
- Keep this gate read-only: it does not dispatch AgentRunner, enqueue runner work, mutate queues/tasks/leases, append audit events, or call LangGraph.

## Out Of Scope

- No AgentRunner dispatch or runner queue mutation.
- No task or worker lease mutation.
- No LangGraph adapter execution.
- No audit event or outbox write.
- No new database table or dependency.
