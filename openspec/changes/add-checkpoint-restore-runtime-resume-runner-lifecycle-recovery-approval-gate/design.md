# Design: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Approval Gate

## Boundary

This gate turns a ready `manual_recovery` plan into a PAAC approval request. It does not execute recovery and does not authorize a retry by itself.

## Data Contract

- `CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryApprovalRecord`
- Approval `request.kind`: `checkpoint_restore_runtime_runner_lifecycle_recovery_approval`
- Approval request payload stores:
  - `recoveryPlanId`
  - `recoveryPlanStatus`
  - `recoveryPlanKind`
  - `lifecycleCompletionVerificationId`
  - `runId`
  - `recoveryRequired`
  - `executionPolicy`
  - `forbiddenRuntimeActions`

## Execution Policy

`checkpoint_restore_runtime_runner_lifecycle_recovery_approval_only_no_retry`

Allowed write:

- Create or reuse one `project_approvals` row.

Forbidden:

- AgentRunner retry
- automatic recovery requeue
- runner queue mutation
- task or worker lease mutation
- project event write
- outbox write
- LangGraph execution

## Projection

`/agentops/graphs` reports:

- `none` when no manual recovery approval is required or no approval has been requested yet
- `requested` when the latest matching approval is requested
- `approved` when the latest matching approval is approved
- `blocked` when the recovery plan itself is blocked
