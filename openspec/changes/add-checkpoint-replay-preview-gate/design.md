# Design

## Boundary

This gate returns a deterministic preview of what a checkpoint replay would consider. It does not apply the replay. It uses the latest checkpoint by default, compares it with the current recovery snapshot, and includes runtime plan compile readiness as a prerequisite.

## Storage

No storage is added. The preview reads:

- `project_checkpoints` for checkpoint snapshot and event cursor
- `project_events` through the saved graph draft records
- `project_approvals` through graph draft review approvals
- current recovery snapshot from existing recovery service
- runtime plan compile DTO from the previous gate

## API

`GET /api/agentops/graphs/replay` accepts `projectId` and optional `checkpointId`, then returns `{ replay }`.

If `checkpointId` is omitted, the latest checkpoint for the project is selected.

## UI

`/agentops/graphs` displays replay preview readiness, issue count, and checkpoint id per graph. No action button is added.

## Future Work

Future gates may add replay diff, explicit approval, dry-run restore packages, and then narrowly-scoped resume. Those remain separate changes.
