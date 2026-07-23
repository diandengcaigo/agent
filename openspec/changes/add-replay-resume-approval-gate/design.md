# Replay Resume Approval Gate Design

## First Principles

Resume approval is the second human gate. It answers: "After seeing the dry-run, has a human explicitly authorized a future resume execution gate?" It does not perform that execution.

The invariants are:

1. Only a `ready` replay dry-run can create a resume approval.
2. Repeated requests for the same dry-run/candidate reuse the existing approval.
3. Creating the approval must not restore checkpoint state or mutate runner state.
4. The approval request must clearly state that execution remains deferred to a later gate.

## Storage

Reuse `project_approvals` with `request.kind = "checkpoint_replay_resume_approval"`.

The request payload stores:

- `checkpointReplayDryRunId`
- `checkpointReplayCandidateId`
- `checkpointId`
- `candidateApprovalId`
- `requestedBy`
- `reason`
- `executionPolicy = "resume_approval_only_no_execution"`
- `forbiddenRuntimeActions`

No new table is introduced.

## API

`POST /api/agentops/graphs/replay/resume-approvals`

Input:

- `projectId`
- optional `approvalId` for the candidate approval
- `requestedBy`
- optional `reason`

Output:

- `{ approval, created }`

Blocked dry-runs return a validation error and do not create approval rows.
