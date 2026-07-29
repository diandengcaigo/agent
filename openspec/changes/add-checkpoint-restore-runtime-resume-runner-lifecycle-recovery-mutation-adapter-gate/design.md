# Design: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Mutation Adapter Gate

## First Principles

Mutation adapter means "record state", not "perform recovery". The only allowed state changes are:

1. Append `checkpoint.restore.runtime_runner.lifecycle_recovery.requested`.
2. Enqueue replay outbox evidence for that event.

The adapter must not retry AgentRunner, requeue tasks, mutate leases, call LangGraph, or mark the recovery approval as executed.

## Behavior

- `POST /api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-mutations`
- Inputs: `projectId`, `expectedIdempotencyKey`, `executedBy`, `confirmRecoveryIntent=true`, optional `recoveryApprovalId` and `reason`.
- The expected idempotency key must match the ready mutation dry-run idempotency key.
- Duplicate execution returns `already_applied`.
- First execution writes exactly one project event and one outbox row.

## Non-Goals

- Do not retry AgentRunner.
- Do not requeue tasks.
- Do not mutate task or worker leases.
- Do not call LangGraph or remote runner adapters.
- Do not resolve or execute the recovery approval.
