# Add Checkpoint Resume Restore Mutation Adapter Gate

## Why

The graph runtime checkpoint resume chain now has a read-only restore mutation dry-run. The next smallest runtime step is a gated adapter that records the approved restore intent and audit evidence without restoring checkpoint state or dispatching any runner.

## What Changes

- Add a restore mutation result contract and API surface.
- Execute only the durable restore-intent writes after a ready dry-run.
- Preserve idempotency for repeated requests.
- Keep checkpoint restore, LangGraph execution, runner dispatch, task mutation, and queue mutation explicitly forbidden.

## Impact

- Affected capability: `orchestrator`
- Affected routes: `/api/agentops/graphs/replay/resume-restore-mutations`
- No new dependency, DB table, runner dispatch, or checkpoint restore runtime is introduced.
