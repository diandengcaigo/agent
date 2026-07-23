# Add Checkpoint Resume Restore Mutation Dry-Run Gate

## Why

Restore execution planning lists the future writes, but AgentHub still needs a read-only dry-run that simulates the mutation impact, duplicate idempotency risk, cursor regression risk, and rollback coverage before any restore mutation adapter can be considered.

## What Changes

- Add a checkpoint resume restore mutation dry-run DTO.
- Add a read-only service and GET API endpoint for dry-run simulation.
- Project dry-run readiness into the graph runtime snapshot and AgentOps graph page.
- Keep checkpoint restore, AgentRunner dispatch, queue mutation, LangGraph execution, and runner state mutation forbidden.

## Impact

- No database migration.
- No checkpoint restore execution.
- No runner dispatch or queue mutation.
- Adds focused contract, service, route, UI, OpenSpec, and tests.
