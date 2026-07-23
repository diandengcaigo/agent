# Add Checkpoint Resume Restore Execution Plan Gate

## Why

Restore readiness proves prerequisites are satisfied, but actual runtime restore still needs a deterministic, reviewable execution plan before any state mutation is allowed.

## What Changes

- Add a restore execution plan DTO that lists touched domains, write order, idempotency key, rollback prerequisites, and human confirmation points.
- Add a read-only service and GET API endpoint for the plan.
- Project plan readiness into the graph runtime snapshot and AgentOps graph page.
- Keep checkpoint restore, AgentRunner dispatch, queue mutation, LangGraph execution, and runner state mutation forbidden.

## Impact

- No database migration.
- No checkpoint restore execution.
- No runner dispatch or queue mutation.
- Adds focused contract, service, route, UI, OpenSpec, and tests.
