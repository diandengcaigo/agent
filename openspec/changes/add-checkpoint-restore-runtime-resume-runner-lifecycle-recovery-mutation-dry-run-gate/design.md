# Design: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Mutation Dry-Run Gate

## First Principles

Recovery mutation dry-run is not recovery execution. It should answer what a future mutation would attempt, what it must not do, and whether the idempotency key would conflict.

The gate therefore only reads:

1. The approved recovery execution plan.
2. Existing project events for duplicate idempotency detection.
3. The failed runner run evidence carried by the execution plan.

## Behavior

- `GET /api/agentops/graphs/replay/checkpoint-restore-runtime-runner-lifecycle-recovery-mutation-dry-run`
- Inputs: `projectId`, optional `recoveryApprovalId`; `approvalId` is accepted as an alias for route compatibility.
- If the recovery execution plan is not ready, the dry-run is `blocked`.
- If the execution plan is ready and no duplicate mutation event exists for the derived idempotency key, the dry-run is `ready`.
- The dry-run returns expected future effects for project event/outbox evidence while marking runner retry, task requeue, lease mutation, and LangGraph calls as forbidden.

## Non-Goals

- Do not retry AgentRunner.
- Do not requeue tasks.
- Do not mutate task or worker leases.
- Do not write project events or outbox rows.
- Do not call LangGraph or remote runner adapters.
- Do not resolve or execute the recovery approval.
