# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Outcome Mutation Adapter Gate

## Why

Retry outcome mutation dry-run prepares the deterministic write contract, but AgentHub still needs the actual mutation adapter gate to append the retry outcome recovery request event and its replay outbox evidence behind an explicit idempotency key.

## What Changes

- Add a retry outcome mutation adapter result DTO.
- Add a write-capable service and POST API route for retry outcome mutation execution.
- Project retry outcome mutation ready/blocked/executed state into `/agentops/graphs`.
- Keep AgentRunner retry, queue mutation, lease mutation, and LangGraph calls forbidden while the adapter writes the retry outcome recovery request event.

## Impact

- Completes the retry outcome mutation slice that follows retry outcome dry-run.
- Gives the graph view a visible execution state for the retry outcome mutation adapter.
- Preserves deterministic idempotency and replay outbox evidence for the mutation write.
