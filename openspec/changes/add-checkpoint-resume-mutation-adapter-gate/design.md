# Design: Checkpoint Resume Mutation Adapter Gate

## First Principles Boundary

The first real checkpoint resume mutation should only make the approved intent durable. It must not restore runtime execution yet.

Minimum durable writes:

1. Verify dry-run readiness and approval version.
2. Insert one `project_recovery_decisions` row with action `checkpoint_resume`.
3. Mark the matching resume approval `EXECUTED`.
4. Append one project event as audit evidence.

## Idempotency

The adapter reuses the write plan idempotency key. If a matching `checkpoint_resume` decision already exists, the adapter returns `already_applied` and does not mark approval or append duplicate audit evidence.

## Transaction Boundary

The decision insert, approval update, and audit event insert happen in one database transaction. The adapter does not call runner, queue, checkpoint restore, or LangGraph code.

## API

`POST /api/agentops/graphs/replay/resume-mutations`

Body:

- `projectId`
- `approvalId`
- `expectedVersion`
- `executedBy`
- `reason`

The response returns the mutation result with decision id, approval id/version, audit event id, and forbidden runtime actions.
