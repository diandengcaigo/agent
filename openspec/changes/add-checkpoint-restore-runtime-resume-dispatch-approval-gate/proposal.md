# Add Checkpoint Restore Runtime Resume Dispatch Approval Gate

## Why

The dispatch dry-run now proves the final pre-dispatch shape without touching runner, queue, lease, event, or LangGraph state. The next safe step is a human approval record that freezes that ready dry-run as an explicit authorization boundary before any future dispatch mutation can exist.

## What Changes

- Add a checkpoint restore runtime resume dispatch approval DTO.
- Add a POST API that requests approval only after dispatch dry-run is ready.
- Project dispatch approval status into `/agentops/graphs` snapshot and graph cards.
- Keep AgentRunner dispatch, queue/task/worker lease mutation, project dispatch event writes, and LangGraph execution forbidden.

## Impact

- No new database table.
- No new runtime dependency.
- Writes only a `project_approvals` row when the dry-run is ready.
- Adds route/service/schema tests and roadmap evidence.
