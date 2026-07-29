# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Execution Adapter Gate

## Why

The retry execution gate provides a formal can-enter signal, but AgentHub needs a controlled adapter boundary for the first actual manual retry handoff. The adapter must call AgentRunner only after verified retry intent evidence, deterministic idempotency, failed run context, and explicit operator confirmation are present.

## What Changes

- Add a lifecycle recovery retry execution adapter result DTO.
- Add a POST execution service and API route for controlled manual retry execution.
- Project retry execution adapter ready/blocked/executed state into `/agentops/graphs`.
- Record retry execution started audit event and replay outbox evidence after the runner executor returns a retry run id.
- Keep task requeue, runner queue mutation, lease mutation, LangGraph calls, and remote runner execution forbidden outside this adapter boundary.

## Impact

- Allows a gated, auditable AgentRunner retry handoff after verified retry intent.
- Preserves replay evidence for source failed run and retry run.
- Sets up the next post-execution verification gate to validate retry execution evidence before lifecycle completion is re-evaluated.
