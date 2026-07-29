# Design

## Decision

Implement the retry execution gate as a read-only projection over `CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostMutationVerification`. The gate returns `ready` only when the post-mutation verification is ready and still carries the retry requested audit event, replay outbox, retry execution plan/idempotency key, failed run context, and forbidden runtime action evidence.

## Non-Goals

- Do not call AgentRunner.
- Do not requeue tasks or mutate worker/task leases.
- Do not append project events or outbox rows.
- Do not call LangGraph.
- Do not implement the future retry execution adapter in this change.

## Runtime Boundary

`canEnterRetryExecutionGate` is true only for a fully ready gate. The only allowed runtime action is `operator_review_retry_execution_gate`; all actual retry effects remain forbidden until a dedicated retry execution adapter gate is implemented.
