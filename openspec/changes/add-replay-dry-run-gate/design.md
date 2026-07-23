# Replay Dry-Run Gate Design

## First Principles

Dry-run answers: "If this ready replay candidate were later executed, what state domains would be considered and what would remain blocked?" It must not perform any state transition.

The invariants are:

1. Only a `ready` replay execution candidate can produce a `ready` dry-run.
2. A blocked or missing candidate produces a blocked dry-run with reasons.
3. The dry-run reads checkpoint metadata, current recovery snapshot, and candidate evidence only.
4. The dry-run never writes project events, approvals, checkpoints, recovery decisions, task rows, leases, queue rows, or runner state.

## Storage

No new storage. The dry-run is an in-memory/read-only DTO derived from existing approvals, checkpoints, and current recovery snapshot.

## API

`GET /api/agentops/graphs/replay/dry-run?projectId=<id>&approvalId=<optional>`

Response:

- `{ dryRun }`

The dry-run includes candidate id/status, checkpoint id, current and checkpoint event cursors, blocked reasons, simulated impacts, and `executionPolicy = "dry_run_only_no_execution"`.
