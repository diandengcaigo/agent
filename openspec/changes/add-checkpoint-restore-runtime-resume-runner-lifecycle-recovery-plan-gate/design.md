# Design

## Boundary

This gate is read-only. It consumes `CheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleCompletionVerification` and emits a deterministic plan object. It does not retry the runner, requeue work, mutate leases, append project events, or create approvals.

## Planning Rules

- If lifecycle completion is blocked, recovery planning is blocked.
- If lifecycle completion is ready and `recoveryRequired` is false, the plan kind is `archive_success`.
- If lifecycle completion is ready and `recoveryRequired` is true, the plan kind is `manual_recovery`.
- Manual recovery plans must include `require_human_approval_before_retry` and `no_auto_retry_from_plan`.
- Successful archive plans preserve output evidence and replay audit readability.

## Projection

The graph snapshot derives recovery plan status from lifecycle completion projection only. This keeps the plan as a product/control-plane view, not a runtime execution path.
