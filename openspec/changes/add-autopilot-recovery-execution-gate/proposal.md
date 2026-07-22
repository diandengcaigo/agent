# Add Autopilot Recovery Execution Gate

## Why

Autopilot can already classify recovery candidates, map them to gated actions, and create human approval requests. The remaining gap is that an approved recovery approval still has no narrow execution surface. Operators must fall back to the generic project recovery endpoint, which loses the explicit approval-to-action trace.

## What Changes

- Add a recovery execution snapshot for approved Autopilot recovery approvals.
- Add a manual execution endpoint for approved `project_recovery_write` approvals.
- Reuse the existing project recovery service for `release_expired_leases` and `requeue_failed_tasks`.
- Mark the approval `EXECUTED` after the recovery service applies or noops the approved action.
- Surface the execution gate in `/autopilot`.

## Out Of Scope

- Automatic execution on approval.
- `retry_run` execution.
- Autopilot code patching.
- Graph runtime, LangGraph state machine wiring, BullMQ/Redis queues, remote runner fleets.
- New database tables or dependencies.
