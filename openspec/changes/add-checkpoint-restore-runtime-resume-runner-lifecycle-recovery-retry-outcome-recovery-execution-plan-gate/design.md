# Design

## Boundary

This gate only produces a read-only retry outcome recovery execution plan. It must not call AgentRunner, append project events, enqueue jobs, mutate leases, or execute LangGraph.

## Service Shape

- `getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeRecoveryExecutionPlan({ projectId, recoveryApprovalId })`
- Load the retry outcome plan and latest matching retry outcome approval.
- Require `status=ready`, `planKind=manual_retry_recovery`, `recoveryRequired=true`, a retry run id, and an `APPROVED` retry outcome approval.
- Reuse the deterministic approval + plan idempotency key for the recovery execution plan.
- Emit planned recovery steps and write order that only prepare the future mutation gate.

## Projection Rules

- Archive-success retry outcome plans report recovery execution plan state `blocked`.
- Manual retry recovery plans without an approved retry outcome approval report `blocked`.
- Approved manual retry recovery plans report `ready` with a deterministic idempotency key.

## UI/API

- Add dedicated GET route:
  `/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-recovery-execution-plans`
- Add the same GET branch to the replay catch-all route.
- Add `/agentops/graphs` metrics, badge, and detail line for retry outcome recovery execution plan state.
