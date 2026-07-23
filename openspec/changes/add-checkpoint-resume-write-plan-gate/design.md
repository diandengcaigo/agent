# Checkpoint Resume Write Plan Gate Design

## First Principles

Every state-changing adapter needs a deterministic plan before it writes. The plan must answer what will be written, in what order, with which idempotency key, and how stale versions or duplicate attempts are rejected.

## Boundary

The write plan is ready when:

- `CheckpointResumeDecisionSchemaGate.status = "ready"`.
- resume approval id, expected approval version, and checkpoint id are present.
- future write contract includes approval version plus checkpoint id idempotency.

This slice only returns the plan. It does not insert a `project_recovery_decisions` row and does not mark the approval executed.

## Planned Order

Future mutating adapter order:

1. Re-read approval and verify expected version/status.
2. Insert `project_recovery_decisions` with action `checkpoint_resume`.
3. Mark approval `EXECUTED`.
4. Append audit/evidence event.
5. Verify snapshot/result and expose rollback evidence.

## Runtime Boundary

Checkpoint restore, queue/task mutation, runner dispatch, node retry, and LangGraph remain forbidden in this slice.
