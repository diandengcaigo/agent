# Add Replay Resume Approval Gate

## Why

Replay dry-run can show a zero-write impact simulation, but a future checkpoint resume still needs a separate explicit human approval before any execution endpoint is introduced.

## What Changes

- Add a replay resume approval DTO backed by existing `project_approvals`.
- Add a service method that creates or reuses a second human approval only when replay dry-run is ready.
- Add a POST API for requesting resume approval.
- Project resume approval status into the Graph Runtime Gate snapshot and page.
- Update the roadmap status after validation.

## Out Of Scope

- No checkpoint resume execution.
- No recovery decision writes.
- No AgentRunner dispatch, node retry, queue mutation, lease mutation, or task mutation.
- No new runtime table.
- No LangGraph adapter integration.
