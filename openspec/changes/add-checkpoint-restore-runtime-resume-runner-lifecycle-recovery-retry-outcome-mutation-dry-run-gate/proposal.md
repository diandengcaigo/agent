# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Outcome Mutation Dry-Run Gate

## Why

Retry outcome approval and retry outcome recovery execution planning already separate the failed retry path from the success archive path, but AgentHub still needs a dry-run boundary before any future retry outcome mutation can be accepted. The dry-run must preview the future retry outcome evidence and deterministic idempotency without calling AgentRunner, requeueing tasks, mutating leases, or writing events.

## What Changes

- Add a checkpoint restore runtime resume runner lifecycle recovery retry outcome mutation dry-run DTO.
- Add a read-only service and GET API.
- Project retry outcome mutation dry-run ready/blocked state into `/agentops/graphs`.
- Simulate future retry outcome mutation effects, write order, idempotency key, duplicate event detection, and forbidden runtime actions.
- Keep runner retry, task requeue, lease mutation, event/outbox writes, and LangGraph calls forbidden.

## Impact

- Gives operators a deterministic preview of the retry outcome mutation before any mutation adapter exists.
- Preserves separation between retry outcome planning, retry outcome dry-run, and future retry outcome mutation execution.
