# Add Checkpoint Resume Restore Post-Mutation Verify Gate

## Why

The restore mutation adapter now records restore intent evidence. Before any real checkpoint restore can be considered, AgentHub needs a read-only gate that proves the restore intent decision, audit event, outbox, graph projection, and runtime prohibitions agree.

## What Changes

- Add a restore post-mutation verification contract and API.
- Derive verification from existing recovery decisions, project events, outbox rows, and graph projection state.
- Surface ready/blocked restore verification status in `/agentops/graphs`.
- Keep the gate read-only: no checkpoint restore, no repair write, no runner dispatch.

## Impact

- Affected capability: `orchestrator`
- Affected route: `/api/agentops/graphs/replay/resume-restore-verifications`
- No new DB table, dependency, queue runtime, or checkpoint restore engine.
