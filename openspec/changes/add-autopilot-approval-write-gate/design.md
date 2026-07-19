# Design

## Approach

The approval write gate reads Autopilot Action Gate candidates and selects only candidates with:

- `gateDecision === 'requires_human_approval'`
- a non-null `projectId`
- `sideEffect === 'project_recovery_write'`

It creates a `project_approvals` row through the existing `createProjectApproval` service. The approval request stores the candidate id, issue id, recovery action, target endpoint, evidence, and `executionPolicy: 'approval_only_no_execution'`.

## Idempotency

The service treats `request.autopilotCandidateId` as the candidate key. If an approval already exists for a candidate, repeat creation returns that approval with `created=false`.

## Safety

This slice does not call project recovery POST routes or recovery service write functions. Approving a request changes only the approval row. Executing approved recovery actions requires a separate gated change with idempotency, rollback, and kill switch behavior.

## Reuse

This slice reuses Autopilot Action Gate, `project_approvals`, `paac-approval-service`, existing project approval pages, and mobile approval projection.
