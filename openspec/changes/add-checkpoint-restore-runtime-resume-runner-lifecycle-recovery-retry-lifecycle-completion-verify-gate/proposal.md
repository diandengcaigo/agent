# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Lifecycle Completion Verify Gate

## Why

Retry post-execution verification proves the retry run was started and recorded, but AgentHub still needs a read-only lifecycle completion gate before treating the retry attempt as complete or recoverable. The gate must verify terminal retry run state, finishedAt, output or error evidence, and recovery readiness without triggering another retry or mutating runtime state.

## What Changes

- Add a lifecycle recovery retry lifecycle completion verification DTO.
- Add a read-only service and GET API route for retry run lifecycle verification.
- Project retry lifecycle completion ready/blocked state into `/agentops/graphs`.
- Verify retry post-execution readiness, retry agent run terminal status, finishedAt, output message/artifact evidence, and failure recovery evidence.
- Keep AgentRunner retry, runner queue mutation, task/worker lease mutation, LangGraph calls, and event/outbox writes forbidden during verification.

## Impact

- Separates retry execution evidence from retry lifecycle outcome evidence.
- Gives operators a visible ready/blocked signal before any next recovery or archive planning is considered.
- Preserves the explicit no-auto-retry/no-requeue safety boundary after a manual retry attempt.
