# Add Autopilot Action Gate Projection

## Summary

Add a read-only Autopilot action gate that converts triage issues into dry-run recovery action candidates with approval or blocked decisions.

## Motivation

Autopilot triage already classifies failed tasks, expired leases, failed runs, and failed tools. The next smallest gated step is to show which actions would be possible, which require human approval, and which are blocked because no safe idempotent write path exists yet.

## Scope

- Add typed action-gate contracts.
- Add a read-only action-gate service.
- Add `GET /api/autopilot/actions`.
- Extend `/autopilot` with action-gate metrics and candidate cards.
- Keep all recovery writes manual through existing project recovery paths.

## Non-Goals

- No automatic patching.
- No automatic lease release or failed-task requeue.
- No run retry implementation.
- No BullMQ, Redis, remote runner, or graph runtime.
