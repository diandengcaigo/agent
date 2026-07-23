# Add Replay Dry-Run Gate

## Why

Replay execution candidates identify which approved replay approvals could later become resume actions. Before adding any execution path, operators need a read-only dry-run that estimates the recovery impact and blocked reasons without restoring checkpoint state.

## What Changes

- Add a replay dry-run DTO for candidate impact simulation.
- Add a read-only service and GET API for replay dry-run results.
- Project dry-run readiness into the Graph Runtime Gate snapshot and page.
- Update the roadmap status after validation.

## Out Of Scope

- No checkpoint resume.
- No recovery decision writes.
- No AgentRunner dispatch, node retry, queue mutation, lease mutation, or task mutation.
- No new runtime table.
- No LangGraph adapter integration.
