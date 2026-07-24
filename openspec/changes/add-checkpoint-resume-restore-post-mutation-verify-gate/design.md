# Design

## Boundary

This gate validates evidence after restore intent recording. It does not apply checkpoint snapshots, advance cursors, mutate runner leases, enqueue real runner work, or call LangGraph.

## Evidence Sources

- `project_recovery_decisions` for the restore intent decision.
- `project_events` for `checkpoint.resume.restore.intent_recorded`.
- `project_event_outbox` for replay durability.
- graph projection for restore mutation adapter state.

## Checks

- restore intent decision exists;
- source checkpoint resume decision exists;
- restore audit event exists;
- outbox row exists;
- graph projection is `executed`;
- runtime restore remains forbidden.

## Next Gate

If this gate is ready, the next change can plan the actual checkpoint restore adapter, still behind rollback and human confirmation controls.
