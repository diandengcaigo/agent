# Design

## Boundary

This gate is read-only. It starts after lifecycle recovery retry lifecycle completion verification and classifies the retry terminal outcome. It does not call AgentRunner, append project events, enqueue jobs, mutate leases, or call LangGraph.

## Service Shape

- `getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryOutcomePlan({ projectId, recoveryApprovalId })`
- Load retry lifecycle completion verification.
- Build a parsed DTO with ready/blocked checks, outcome classification, recommended action, archive steps, recovery steps, and evidence references.

## Planning Rules

- Retry lifecycle completion verification must be `ready`.
- The retry terminal lifecycle outcome must be present.
- `complete` and `finalized` retry outcomes produce `archive_retry_success` with `archive_retry_success_evidence`.
- `failed`, `aborted`, and `cancelled` retry outcomes produce `manual_retry_recovery` with `open_manual_retry_recovery_review`.
- Any additional retry after a failed retry outcome requires a future human approval gate.
- Planning itself must not retry AgentRunner, mutate queues or leases, write events/outbox, or execute LangGraph.

## UI/API

- Add dedicated GET route:
  `/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-outcome-plans`
- Add the same GET branch to the replay catch-all route.
- Add `/agentops/graphs` metrics, badge, and detail line for retry outcome planning.
