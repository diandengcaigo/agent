# Design

## First Principles Boundary

Runtime resume is a high-risk action because it can change runner state, task leases, queue state, and external execution flow. The current planned evidence is necessary but not sufficient to execute. Therefore this change only opens a read-only execution gate when all evidence is already verified.

## Gate Inputs

- `CheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification`
- Planned audit event id
- Replay outbox id
- Runtime dry-run id
- Runtime execution plan id
- Checkpoint restore decision id
- Resume approval id
- Checkpoint id
- Deterministic idempotency key

## Gate Output

The DTO reports:

- `status`: `ready` only when post-mutation verification is ready and planned evidence is complete.
- `allowedRuntimeAction`: fixed to `manual_runtime_resume_gate_ready`.
- `executionPolicy`: fixed to `checkpoint_restore_runtime_resume_execution_gate_only_no_runner_dispatch`.
- `forbiddenRuntimeActions`: includes AgentRunner dispatch, queue mutation, task mutation, lease release, and LangGraph adapter execution.

## Non-Goals

- Do not dispatch AgentRunner.
- Do not enqueue runner tasks.
- Do not release worker or task leases.
- Do not mark tasks resumed.
- Do not call LangGraph.
- Do not write repair events.
