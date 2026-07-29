# Design

## First Principles Boundary

Checkpoint restore is not runner resume. The minimum useful restore step is to make the verified checkpoint snapshot and project projection recoverable as durable evidence while preserving every runtime side-effect boundary.

The adapter therefore performs only three writes:

- `project_recovery_decisions` row with `action='checkpoint_resume'` and `payload.checkpointRestoreApplied=true`
- `project_events` audit row with `type='checkpoint.resume.checkpoint_restore.applied'`
- `project_event_outbox` row for project replay consumers

It does not update `projects`, `project_tasks`, runner leases, dispatch queues, agent runs, graph run state, or LangGraph state.

## Idempotency

The idempotency key is deterministic:

`checkpoint_restore_adapter:{projectId}:{checkpointId}:{restoreRecoveryDecisionId}:{resumeApprovalId}`

Existing audit events with the matching idempotency key return `already_applied` and perform no writes.

## Reuse

This change reuses existing SQLite tables, Drizzle transaction boundaries, recovery decisions, project events, project outbox, and checkpoint snapshots. No new queue, graph, checkpoint, or state-machine dependency is introduced.
