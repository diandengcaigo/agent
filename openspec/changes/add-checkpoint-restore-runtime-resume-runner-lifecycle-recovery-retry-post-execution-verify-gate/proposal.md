# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Post-Execution Verify Gate

## Why

The retry execution adapter can start a manual retry run and persist retry execution evidence, but AgentHub still needs a read-only gate that proves the retry handoff is complete before any lifecycle completion re-evaluation happens. The verification must validate the audit event, replay outbox, retry run lineage, graph projection, and forbidden runtime actions without mutating runtime state.

## What Changes

- Add a lifecycle recovery retry post-execution verification DTO.
- Add a read-only service and GET API route for retry execution evidence verification.
- Project retry post-execution verify ready/blocked state into `/agentops/graphs`.
- Verify retry execution started audit event, replay outbox, payload completeness, retry run id, agent run lineage, and forbidden queue/lease/LangGraph actions.
- Keep AgentRunner calls, task requeue, runner queue mutation, lease mutation, LangGraph calls, and remote runner execution forbidden during verification.

## Impact

- Closes the evidence loop after controlled retry execution.
- Gives operators a visible ready/blocked signal before retry lifecycle completion is re-evaluated.
- Sets up the next retry lifecycle completion verification gate.
