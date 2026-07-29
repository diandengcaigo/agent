# Design

## Principles

- Retry mutation adapter records retry intent only; it does not retry AgentRunner.
- The dry-run idempotency key is the adapter idempotency key.
- A successful adapter writes exactly one project event and one replay outbox item.
- Duplicate execution returns `already_applied` and writes nothing.
- Post-mutation verification remains a separate gate.

## Event

`checkpoint.restore.runtime_runner.lifecycle_recovery.retry_requested`

The event payload includes the retry mutation dry-run id, retry mutation idempotency key, retry execution plan id, retry execution idempotency key, recovery intent evidence, recovery approval/recovery plan ids, lifecycle completion verification id, source run id, expected dry-run effects, forbidden runtime actions, and the execution policy.

## Forbidden Runtime Actions

The adapter does not call AgentRunner, dispatch remote runner work, requeue tasks, mutate runner/task/worker leases, mark approvals executed, or call LangGraph.
