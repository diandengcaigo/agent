# Design

## Boundary

This gate is read-only. It consumes the post-execution verification result, the recorded `agent_runs` row, and run-scoped messages. It does not invoke `AgentRunner`, enqueue jobs, mutate task or worker leases, append project events, or repair failed runs.

## Verification Rules

- Post-execution verification must be `ready`.
- `agent_runs` row must exist for the recorded run id.
- Run status must be terminal: `complete`, `finalized`, `failed`, `aborted`, or `cancelled`.
- Terminal runs must have `finishedAt`.
- `complete` and `finalized` require at least one complete agent output message or artifact reference linked to the run id.
- `failed`, `aborted`, and `cancelled` set `recoveryRequired: true` and require error evidence as the manual recovery entry.

## Projection

The graph snapshot derives lifecycle completion status from durable run rows and run messages already associated with the project primary conversation. This keeps the UI projection aligned with the API without adding a new table.
