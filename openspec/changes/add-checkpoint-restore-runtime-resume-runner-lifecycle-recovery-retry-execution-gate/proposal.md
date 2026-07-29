# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Execution Gate

## Why

The retry post-mutation verification gate proves durable retry intent evidence, but AgentHub still needs a separate execution-entry boundary before any adapter is allowed to perform a real runner retry. That boundary must answer whether operators may proceed to the retry execution adapter while keeping this gate itself read-only and side-effect free.

## What Changes

- Add a checkpoint restore runtime resume runner lifecycle recovery retry execution gate DTO.
- Add a read-only service and GET API derived from retry post-mutation verification.
- Project retry execution gate ready/blocked state into `/agentops/graphs`.
- Verify retry intent audit/outbox evidence, retry execution plan/idempotency, failed run context, operator review, and forbidden runtime actions.
- Keep runner retry, task requeue, lease mutation, event/outbox writes, and LangGraph calls forbidden.

## Impact

- Gives operators a durable retry execution entry gate after verified retry intent.
- Preserves separation between intent verification and the future execution adapter.
- Enables the next gate to start from a formal can-enter signal instead of directly executing from post-mutation verification.
