# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Mutation Adapter Gate

## Why

The recovery mutation dry-run simulates future effects, but operators still need a controlled adapter gate that records manual recovery intent as durable evidence. This gate must remain intentionally short of runner retry: it records the intent and outbox evidence only.

## What Changes

- Add a checkpoint restore runtime resume runner lifecycle recovery mutation result DTO.
- Add an idempotent transaction service and POST API.
- Project recovery mutation ready/blocked/executed state into `/agentops/graphs`.
- Write only a manual recovery intent project event and replay outbox evidence.
- Keep runner retry, task requeue, lease mutation, and LangGraph calls forbidden.

## Impact

- Creates durable audit evidence that manual recovery has been requested after dry-run.
- Preserves the later separation between recovery intent recording and any future actual retry adapter.
