# Checkpoint Resume Execution Dry-Run Gate Design

## First Principles

The final step before a write is a dry-run against current durable state. It must prove the planned idempotency key has not already been consumed, the target decision payload is complete, and the future write order can be followed.

## Boundary

The dry-run is ready when:

- `CheckpointResumeWritePlan.status = "ready"`.
- idempotency key exists.
- no existing `checkpoint_resume` recovery decision matches the same approval/version/checkpoint payload.
- approval id, expected version, checkpoint id, decision payload, and write order are present.

## Runtime Boundary

The dry-run reports future expected writes but does not perform them. It does not insert decisions, mark approvals executed, restore checkpoints, dispatch runners, mutate tasks, or call LangGraph.
