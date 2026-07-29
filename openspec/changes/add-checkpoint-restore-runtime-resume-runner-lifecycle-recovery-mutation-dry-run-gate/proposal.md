# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Mutation Dry-Run Gate

## Why

The recovery execution plan gate produces an approved, deterministic recovery plan, but AgentHub still needs a read-only simulation before any mutation path can record recovery intent. The dry-run gate makes the future mutation effects explicit while preserving the invariant that no runner retry, requeue, lease mutation, event write, outbox write, or LangGraph call happens in dry-run.

## What Changes

- Add a checkpoint restore runtime resume runner lifecycle recovery mutation dry-run DTO.
- Add a read-only service and GET API that require a ready recovery execution plan.
- Project mutation dry-run ready/blocked state into `/agentops/graphs`.
- Include simulated write order, expected future effects, idempotency checks, and forbidden runtime actions.

## Impact

- Gives operators a deterministic view of what a future recovery mutation gate would do.
- Keeps manual runner recovery split into execution plan, dry-run, and later explicit mutation adapter gates.
