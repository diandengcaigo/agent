# Design

## Boundary

The execution gate is a manual bridge from an approved Autopilot recovery approval to existing project recovery commands. It does not decide what to do, create approvals, or execute automatically. It only verifies that an existing approval is safe for this narrow slice and then delegates to the current recovery service.

## Reused Modules

- `project_approvals` and `paac-approval-service` for approval state and optimistic version checks.
- `project-recovery-service` for the actual project task state changes and recovery decision records.
- Existing `/autopilot` control page and Roadmap domain contracts for the UI/API projection.

## Execution Rules

An approval is executable only when all conditions hold:

- `status === 'APPROVED'`
- `request.kind === 'autopilot_recovery_action'`
- `request.sideEffect === 'project_recovery_write'`
- `request.action` is `release_expired_leases` or `requeue_failed_tasks`
- `expectedVersion` matches the approval version
- `executedBy` is non-empty

The service runs the recovery action first, then marks the approval executed through `executeApproval`. This preserves recovery failure visibility. A future transaction-level hardening slice can unify both writes in one transaction if the recovery and approval services expose a shared transaction boundary.

## UI

`/autopilot` adds a Recovery Execution Gate card under Approval Write Gate. It lists approved, blocked, and already executed recovery approvals with the action, project, approval id, version, and blocking reason. Only approved supported actions show an execution button.
