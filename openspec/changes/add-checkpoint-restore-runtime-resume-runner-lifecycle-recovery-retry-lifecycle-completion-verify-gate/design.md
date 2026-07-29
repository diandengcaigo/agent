# Design

## Boundary

This gate is read-only. It starts after lifecycle recovery retry post-execution verification and inspects the retry run lifecycle only. It does not call AgentRunner, append project events, enqueue jobs, mutate leases, or call LangGraph.

## Service Shape

- `getCheckpointResumeCheckpointRestoreRuntimeResumeRunnerLifecycleRecoveryRetryLifecycleCompletionVerification({ projectId, recoveryApprovalId })`
- Load retry post-execution verification.
- Read `agent_runs` by `retryRunId`.
- Read output `messages` by retry `conversationId` and `retryRunId`.
- Build a parsed DTO with ready/blocked checks and evidence references.

## Verification Rules

- Retry post-execution verification must be `ready`.
- The retry run row must exist.
- The retry run must be terminal: `complete`, `finalized`, `failed`, `aborted`, or `cancelled`.
- The retry run must have `finishedAt`.
- Successful terminal runs require output message or artifact evidence.
- Failed, aborted, or cancelled retry runs require error evidence for future manual recovery planning.
- Verification itself must not retry AgentRunner, mutate queues or leases, write events/outbox, or execute LangGraph.

## UI/API

- Add dedicated GET route:
  `/api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-retry-lifecycle-completion-verifications`
- Add the same GET branch to the replay catch-all route.
- Add `/agentops/graphs` metrics, badge, and detail line for retry lifecycle completion verification.
