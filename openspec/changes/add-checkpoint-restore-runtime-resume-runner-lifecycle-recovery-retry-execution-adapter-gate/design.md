# Design

## Decision

Implement the retry execution adapter as a POST-only mutation boundary derived from `CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryExecutionGate`. The adapter requires `confirmRetryExecution=true`, a deterministic `retry_execution_started` idempotency key, source failed run context, and a runner executor that returns the retry run id.

## Runtime Boundary

The adapter may call `AgentRunner.run()` through a mockable executor and may write exactly two evidence rows: a project audit event and a project replay outbox row. It must not mutate project tasks, runner queues, task leases, worker leases, LangGraph state, or remote runner state directly.

## Idempotency

Duplicate execution by the same idempotency key returns `already_applied` with the original audit event and retry run id. It does not call the runner executor again and does not write another outbox item.
