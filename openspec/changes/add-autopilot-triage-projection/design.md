# Autopilot Triage Projection Design

## Scope

This change creates the first Autopilot gate: read-only diagnosis. It does not repair anything.

## Sources

- `project_tasks`: failed, blocked, and expired running tasks.
- `worker_leases`: expired active leases.
- `agent_runs`: failed, aborted, and cancelled runs.
- `tool_invocations`: failed and aborted tools.

## Projection

`AutopilotTriageSnapshot` contains summary counts and issues. Each issue includes:

- source and source id,
- classification,
- risk,
- recommended strategy,
- evidence references,
- next action.

## Safety

The page and API are read-only. Recovery actions remain in existing project recovery endpoints and require explicit operator action. Later automated repair must add policy, idempotency, rollback, and verification gates.
