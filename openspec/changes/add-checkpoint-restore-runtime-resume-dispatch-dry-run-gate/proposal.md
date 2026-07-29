# Add Checkpoint Restore Runtime Resume Dispatch Dry-Run Gate

## Why

The runtime resume execution gate can now prove that planned evidence is complete enough for a future manual runtime resume boundary. The next safe step is still not actual AgentRunner dispatch. It is a read-only dry-run that simulates runner dispatch impact, rechecks active leases, models idempotency conflicts, and keeps a kill switch requirement visible.

## What Changes

- Add a checkpoint restore runtime resume dispatch dry-run DTO.
- Add a GET API that derives the dry-run from the execution gate and current lease state.
- Project dry-run status into `/agentops/graphs` snapshot and graph cards.
- Keep AgentRunner dispatch, queue/task/lease mutation, and LangGraph execution forbidden.

## Impact

- No new database table.
- No new runtime dependency.
- No runner dispatch or queue mutation.
- Adds route/service/schema tests and roadmap evidence.
