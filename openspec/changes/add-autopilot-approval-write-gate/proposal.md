# Add Autopilot Approval Write Gate

## Summary

Add a gated write path that turns eligible Autopilot action candidates into pending project approvals without executing the recovery action.

## Motivation

Autopilot Action Gate can explain which recovery actions require human approval. The next smallest step is to persist those candidates as `REQUESTED` approvals so existing desktop and mobile approval surfaces can review them.

## Scope

- Add typed approval-gate contracts.
- Add a service that projects creatable approval candidates and creates pending approvals.
- Add `GET` and `POST` support at `/api/autopilot/approvals`.
- Extend `/autopilot` with an Approval Write Gate panel and a create-approval button.
- Keep recovery execution manual and separate.

## Non-Goals

- No lease release.
- No failed-task requeue.
- No run retry.
- No approval auto-execution.
- No Graph runtime, BullMQ, Redis, or remote runner fleet.
