# Design

## Boundary

This gate executes the retry outcome mutation behind a deterministic idempotency key. It does not retry AgentRunner, mutate leases, call LangGraph, or requeue work. It only writes the retry outcome recovery request event and its replay outbox evidence when the dry-run is ready.

## Service Shape

- `executeCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeMutation({ projectId, recoveryApprovalId, expectedIdempotencyKey, executedBy, confirmRetryOutcomeMutation, reason })`
- Load the retry outcome mutation dry-run.
- Reject when the dry-run is not ready or the idempotency key does not match.
- Write a retry outcome recovery request audit event and replay outbox entry in one transaction.
- Return executed/already_applied results with deterministic write order and evidence refs.

## UI/API

- Add POST route:
  `/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-mutations`
- Add the same POST branch to the replay catch-all route.
- Add `/agentops/graphs` metrics, badge, and detail line for retry outcome mutation execution state.
