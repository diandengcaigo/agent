# Design

## Boundary

The gate runs after `checkpoint.restore.runtime_runner.lifecycle_recovery.requested` has been recorded by the mutation adapter. It reads:

- lifecycle recovery mutation dry-run result,
- matching `project_events` row by deterministic idempotency key,
- matching `project_event_outbox` row,
- graph projection status derived from the same event evidence.

It does not write to `project_events`, `project_event_outbox`, tasks, leases, approvals, agent runs, or LangGraph adapters.

## Checks

The verification returns `ready` only when every check passes:

- recovery mutation audit event exists,
- audit event type is `checkpoint.restore.runtime_runner.lifecycle_recovery.requested`,
- replay outbox exists for the event,
- payload carries dry-run, idempotency key, execution plan, approval, recovery plan, lifecycle verification, run id, expected effects, forbidden runtime actions, and policy,
- graph projection reports mutation `executed`,
- runner retry remains forbidden,
- queue/requeue/lease mutation remains forbidden,
- LangGraph execution remains forbidden.

Any missing evidence returns `blocked` with reasons; the gate does not repair state.
