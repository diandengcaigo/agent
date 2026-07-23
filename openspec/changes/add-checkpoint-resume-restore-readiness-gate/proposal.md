# Add Checkpoint Resume Restore Readiness Gate

## Why

Checkpoint resume now has an approved mutation adapter and a post-mutation verification gate, but the system still needs one more read-only restore readiness gate before any runtime restore can be considered.

## What Changes

- Add a restore readiness DTO that checks checkpoint snapshot, event cursor, project version, runner idle/paused state, and pre-resume checkpoint evidence.
- Add a read-only service and GET API endpoint for restore readiness.
- Project restore readiness status into the graph runtime snapshot and AgentOps graph page.
- Keep checkpoint restore, AgentRunner dispatch, LangGraph adapter execution, queue mutation, and runner state mutation forbidden.

## Impact

- No database migration.
- No runtime restore implementation.
- No runner dispatch or queue mutation.
- Adds focused service, route, contract, UI, and roadmap tests.
