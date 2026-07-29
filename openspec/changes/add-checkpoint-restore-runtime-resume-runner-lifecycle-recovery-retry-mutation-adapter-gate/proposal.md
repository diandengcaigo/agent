# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Mutation Adapter Gate

## Why

The retry mutation dry-run previews a future manual retry intent, but AgentHub still needs a controlled adapter gate to persist that operator intent before any post-mutation verification can run. The adapter must record durable retry evidence without actually retrying the failed runner, requeueing tasks, mutating leases, or calling LangGraph.

## What Changes

- Add a checkpoint restore runtime resume runner lifecycle recovery retry mutation result DTO.
- Add a transaction-backed adapter service and POST API.
- Project retry mutation ready/blocked/executed state into `/agentops/graphs`.
- Write exactly one `checkpoint.restore.runtime_runner.lifecycle_recovery.retry_requested` project event and one replay outbox item for a new idempotency key.
- Return `already_applied` for duplicate retry mutation requests without additional writes.
- Keep runner retry, task requeue, lease mutation, approval execution, and LangGraph calls forbidden.

## Impact

- Gives operators a durable, auditable retry intent boundary after dry-run.
- Preserves separation between retry intent recording and any future actual retry execution.
- Enables the next post-mutation verify gate to validate event/outbox/payload/projection consistency before proceeding.
