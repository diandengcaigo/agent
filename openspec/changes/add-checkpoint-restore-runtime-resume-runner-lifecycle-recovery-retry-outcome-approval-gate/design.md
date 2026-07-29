# Design

## Boundary

This gate creates a PAAC approval record only for manual retry recovery outcome plans. It does not append project events, enqueue jobs, mutate leases, call AgentRunner, or execute LangGraph.

## Service Shape

- `requestCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomeApproval({ projectId, recoveryApprovalId, requestedBy, reason })`
- Load retry outcome plan.
- Require `status=ready`, `planKind=manual_retry_recovery`, `recoveryRequired=true`, and a retry run id.
- Reuse any existing approval for the same retry outcome plan.
- Create a high-risk project approval with forbidden runtime actions and no-retry execution policy.

## Projection Rules

- Archive-success retry outcome plans report approval state `none`.
- Manual retry recovery plans without an approval report `blocked`.
- Requested approvals report `requested`.
- Approved approvals report `approved`.
- Rejected, expired, cancelled, or executed approvals report `blocked`.

## UI/API

- Add dedicated POST route:
  `/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-approvals`
- Add the same POST branch to the replay catch-all route.
- Add `/agentops/graphs` metrics, badge, and detail line for retry outcome approval state.
