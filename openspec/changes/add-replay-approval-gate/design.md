# Replay Approval Gate Design

## First Principles

Replay approval is a control-plane gate, not a runtime action. The system must preserve three invariants:

1. A replay cannot be approved unless the preview is currently `ready`.
2. Creating the approval must not change checkpoint, task, runner, lease, queue, or recovery state.
3. Repeated requests for the same checkpoint preview must reuse the existing approval instead of creating overlapping human gates.

## Storage

Reuse `project_approvals` with `request.kind = "checkpoint_replay_approval"`.

The request payload stores:

- `checkpointReplayPreviewId`
- `checkpointId`
- `compileApprovalId`
- `requestedBy`
- `reason`
- `executionPolicy = "approval_only_no_execution"`
- `forbiddenRuntimeActions`

No new table is introduced. The approval itself is the durable evidence that the operator reviewed the replay preview.

## API

`POST /api/agentops/graphs/replay/approvals`

Input:

- `projectId`
- optional `checkpointId`
- `requestedBy`
- optional `reason`

Output:

- `{ approval, created }`

Blocked previews return a validation error and do not create approval rows.
