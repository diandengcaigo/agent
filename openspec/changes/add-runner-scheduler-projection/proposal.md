# Add Runner Scheduler Projection

## Why

WP0-WP7 delivered the project control-plane slices, but the next gated step needs an operator-visible runner scheduling view before Autopilot, graph runtime, or remote runner fleet work can be safely enabled. Operators need to see runner capacity, active leases, schedulable tasks, candidate scoring, and the reason a runner is recommended.

## What Changes

- Add a read-only runner scheduler projection service.
- Add `GET /api/workers/scheduler`.
- Add `/workers/scheduler` as an operator page.
- Reuse existing `worker_nodes`, `worker_leases`, and `project_tasks` rows.
- Update the roadmap HTML after this work package.

## Non-Goals

- No Redis, BullMQ, Kubernetes, gRPC, mTLS, remote runner fleet, or new scheduler dependency.
- No automatic task claiming, preemption, reassignment, or Autopilot patching.
- No database migration.
