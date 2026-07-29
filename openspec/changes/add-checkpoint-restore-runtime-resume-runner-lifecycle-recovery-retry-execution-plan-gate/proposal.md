# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Execution Plan Gate

## Why

Recovery intent verification proves that manual recovery was requested, but AgentHub still needs a separate boundary before any actual runner retry can occur. The retry execution plan gate translates verified recovery evidence into a deterministic, reviewable future retry plan without executing retry behavior.

## What Changes

- Add a checkpoint restore runtime resume runner lifecycle recovery retry execution plan DTO.
- Add a read-only service and GET API.
- Project retry execution plan ready/blocked state into `/agentops/graphs`.
- Generate retry execution idempotency key, retry request inputs, execution steps, write order, rollback prerequisites, and human confirmation points.
- Keep runner retry, task requeue, lease mutation, event/outbox mutation, and LangGraph calls forbidden.

## Impact

- Gives operators a stable review artifact before any retry mutation gate.
- Preserves strict separation between verified recovery intent and future retry execution.
