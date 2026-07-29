# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Mutation Dry-Run Gate

## Why

The retry execution plan defines a future manual retry, but AgentHub still needs a dry-run boundary before any retry mutation can be accepted. The dry-run must preview future retry evidence and idempotency without calling AgentRunner, requeueing tasks, mutating leases, or writing events.

## What Changes

- Add a checkpoint restore runtime resume runner lifecycle recovery retry mutation dry-run DTO.
- Add a read-only service and GET API.
- Project retry mutation dry-run ready/blocked state into `/agentops/graphs`.
- Simulate future retry mutation effects, write order, idempotency key, duplicate event detection, and forbidden runtime actions.
- Keep runner retry, task requeue, lease mutation, event/outbox writes, and LangGraph calls forbidden.

## Impact

- Gives operators a deterministic preview of the retry mutation before any mutation adapter exists.
- Preserves separation between retry planning, retry dry-run, and future retry mutation execution.
