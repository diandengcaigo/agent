# Add Autopilot Triage Projection

## Why

Runner scheduling is now inspectable, but Autopilot must not start by automatically patching code. The next safe slice is a read-only triage queue that classifies failed, blocked, expired, and aborted work and explains the recommended recovery strategy.

## What Changes

- Add an Autopilot triage contract.
- Add a read-only projection service for failed tasks, expired leases, failed runs, and failed tools.
- Add `GET /api/autopilot`.
- Add `/autopilot` as an operator page.
- Update the roadmap HTML after validation.

## Non-Goals

- No code patching, automatic retry, task mutation, lease release, XState runtime, BullMQ dependency, or desktop automation.
- No new database tables.
- No high-risk action execution.
