# Design

## First Principles

Runtime resume must separate durable operator intent from actual execution. This adapter records that a ready dry-run has been accepted as planned evidence, but it does not resume any runtime work.

The minimal safe mutation has only two writes:

- a `checkpoint.restore.runtime_resume.planned` project event;
- a `project_event_outbox` row for replay/audit consumption.

## Contract

`CheckpointResumeCheckpointRestoreRuntimeResumeMutationResult` records:

- the source dry-run and execution plan ids;
- checkpoint restore decision id, resume approval id, checkpoint id, and deterministic idempotency key;
- audit event and outbox ids;
- write order, executed write count, forbidden runtime actions, and evidence.

## Idempotency

The adapter uses `checkpoint.restore.runtime_resume:${idempotencyKey}` as the project event idempotency key. Replays return `already_applied` and perform zero additional writes.

## Runtime Boundary

The adapter is not a runner. It does not enqueue, dispatch, release leases, mutate tasks, retry nodes, or call LangGraph. Those remain for a later explicit execution gate.
