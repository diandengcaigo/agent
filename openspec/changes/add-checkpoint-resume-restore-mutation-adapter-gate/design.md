# Design

## Boundary

This gate is a mutation adapter, not the restore engine. It may append durable evidence that an operator accepted a ready restore dry-run. It must not apply checkpoint snapshots, mutate runner leases, release queues, dispatch agents, or call a LangGraph runtime.

## Reuse

Reuse the existing checkpoint resume mutation adapter pattern: zod contracts, service-level input validation, SQLite transaction, idempotency lookup, `project_recovery_decisions`, `project_events`, and `project_event_outbox`.

## Writes

When ready, the adapter writes:

- a `checkpoint_resume` recovery decision with `payload.restoreMutationDryRunId` and `payload.restoreExecutionPlanId`;
- a `checkpoint.resume.restore.intent_recorded` audit event keyed by `checkpoint.resume.restore:<idempotencyKey>`;
- a project replay outbox row for the audit event.

## Non-Goals

- Do not create a new recovery action enum.
- Do not mark the resume approval again.
- Do not restore project snapshots or event cursors.
- Do not dispatch or resume a runner.
