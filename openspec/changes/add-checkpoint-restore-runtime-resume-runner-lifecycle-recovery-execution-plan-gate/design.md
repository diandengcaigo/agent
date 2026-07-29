# Design: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Execution Plan Gate

## First Principles

Manual recovery is a high-risk runtime action. Approval proves intent, but it does not define the exact recovery execution surface. The execution plan gate therefore remains read-only and answers:

1. Which approved recovery approval authorizes the plan?
2. Which failed runner run and manual recovery plan are in scope?
3. What deterministic idempotency key will a future mutation gate use?
4. Which recovery preparation steps are permitted before mutation?
5. Which runtime actions remain explicitly forbidden?

## Behavior

- `GET /api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-execution-plan`
- Inputs: `projectId`, optional `recoveryApprovalId`; `approvalId` is accepted as an alias for route compatibility.
- If no approval exists or the selected approval is not `APPROVED`, the response is `blocked`.
- If the selected approval points to a ready `manual_recovery` plan with `recoveryRequired=true` and a linked `runId`, the response is `ready`.
- The idempotency key is deterministic: `checkpoint_restore_runtime_runner_lifecycle_recovery_execution_plan:{recoveryPlanId}:{recoveryApprovalId}`.

## Non-Goals

- Do not retry AgentRunner.
- Do not requeue tasks.
- Do not mutate task or worker leases.
- Do not write project events or outbox rows.
- Do not call LangGraph or remote runner adapters.
- Do not mark the recovery approval as executed.
