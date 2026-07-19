# Runner Scheduler Projection Design

## Scope

This change is the first gated Runner scheduling slice after the WP0-WP7 roadmap landing. It creates an inspectable projection only.

## Existing Sources

- `worker_nodes`: runner status, capabilities, current task, resource pressure, heartbeat.
- `worker_leases`: active task leases.
- `project_tasks`: schedulable project task status, role, kind, lease owner, lease expiry.

## Projection

`RunnerSchedulerSnapshot` contains:

- `summary`: worker counts, online/busy counts, active leases, queued tasks, no-capacity tasks.
- `queue`: schedulable task rows with required capabilities, candidates, recommended runner, scheduling state, and next action.

Candidate score is deterministic and local:

- starts from worker status,
- subtracts active leases and resource pressure,
- adds capability match,
- blocks offline/private workers.

## Safety Boundary

The projection is read-only. It does not call `claimTask`, does not alter leases, and does not dispatch work. Later runtime scheduling must add policy checks, idempotency keys, rollback behavior, and separate tests.
