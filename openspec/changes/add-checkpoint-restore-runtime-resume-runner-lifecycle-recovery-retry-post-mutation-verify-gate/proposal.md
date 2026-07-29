# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Post-Mutation Verify Gate

## Why

The retry mutation adapter records durable retry intent evidence, but AgentHub needs a read-only verification boundary before any later retry execution gate can exist. The verification must prove the retry requested event, replay outbox, payload, projection, and forbidden runtime actions are consistent without writing repair evidence or retrying the runner.

## What Changes

- Add a checkpoint restore runtime resume runner lifecycle recovery retry post-mutation verification DTO.
- Add a read-only service and GET API.
- Project retry post-mutation verify ready/blocked state into `/agentops/graphs`.
- Verify retry requested event type, replay outbox presence, payload completeness, graph projection execution, and forbidden runtime actions.
- Keep runner retry, task requeue, lease mutation, event/outbox repair writes, and LangGraph calls forbidden.

## Impact

- Gives operators a durable verification boundary after retry intent recording.
- Preserves separation between retry intent evidence and any future actual retry execution.
- Enables the next gate to start from verified retry intent evidence rather than raw mutation output.
