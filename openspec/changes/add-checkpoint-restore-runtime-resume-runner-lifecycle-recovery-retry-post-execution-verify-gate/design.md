# Design

## Boundary

This gate is read-only. It starts after lifecycle recovery retry execution adapter evidence exists and before retry lifecycle completion verification. It does not call AgentRunner, enqueue tasks, mutate leases, or call LangGraph.

## Service Shape

- `getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryPostExecutionVerification({ projectId, recoveryApprovalId })`
- Load the retry execution gate to derive the expected retry execution started idempotency key.
- Read the retry execution started project event by idempotency key.
- Read the replay outbox by event id.
- Read the retry `agent_runs` row by `retryRunId`.
- Build a parsed DTO containing ready/blocked checks and evidence references.

## Verification Rules

- The retry execution audit event must exist and use `checkpoint.restore.runtime_runner.lifecycle_recovery.retry_execution_started`.
- The replay outbox must exist.
- The payload must include retry execution gate/idempotency, retry mutation evidence, retry execution plan, source run id, retry run id, conversation, agent, trigger message, retry runner args, kill switch, mode, and policy.
- The retry run id must have a matching `agent_runs` row.
- The retry run row must match conversation, agent, and trigger message lineage.
- Graph projection must report retry execution adapter `executed`.
- Runner queue, task/worker lease, and LangGraph mutations must remain forbidden.

## UI/API

- Add dedicated GET route:
  `/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-post-execution-verifications`
- Add the same GET branch to the replay catch-all route.
- Add `/agentops/graphs` metrics, badge, and detail line for retry post-execution verification.
