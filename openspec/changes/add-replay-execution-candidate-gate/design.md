# Replay Execution Candidate Gate Design

## First Principles

This gate answers one question: "Is there an approved replay approval that can be considered for a future execution gate?" It does not execute that future gate.

The invariants are:

1. Only `APPROVED` `checkpoint_replay_approval` rows become `ready` candidates.
2. `REQUESTED`, rejected, expired, cancelled, or missing approvals are visible as blocked or absent state.
3. Reading candidates must not write project events, recovery decisions, checkpoints, tasks, leases, queues, or runner state.

## Storage

No new storage. Candidates are derived from `project_approvals.request.kind = "checkpoint_replay_approval"`.

## API

`GET /api/agentops/graphs/replay/execution-candidates?projectId=<id>`

Response:

- `{ candidate }`

The candidate includes approval id/status/version, checkpoint id, compile approval id, readiness, blocked reason, target action, target endpoint, and `executionPolicy = "candidate_only_no_execution"`.
