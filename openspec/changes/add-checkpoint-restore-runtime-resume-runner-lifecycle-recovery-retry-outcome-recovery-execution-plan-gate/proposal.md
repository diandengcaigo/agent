# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Outcome Recovery Execution Plan Gate

## Why

Retry outcome approval separates the failed retry path from the success archive path, but AgentHub still needs a separate execution-plan gate before any future recovery mutation can happen. This gate should turn an approved manual retry recovery outcome into a deterministic, read-only plan with stable idempotency, planned recovery steps, and a strict no-retry boundary.

## What Changes

- Add a lifecycle recovery retry outcome recovery execution plan DTO.
- Add a GET API route for the retry outcome recovery execution plan.
- Project retry outcome recovery execution plan status into `/agentops/graphs`.
- Require an approved manual retry recovery outcome approval before the plan is ready.
- Keep additional AgentRunner retry, queue mutation, lease mutation, event/outbox writes, and LangGraph execution forbidden during the planning gate.

## Impact

- Makes the retry failure recovery path explicit after human approval.
- Preserves separation between approval and any future retry recovery mutation gate.
- Keeps the no-retry boundary deterministic and visible in both API and graph projections.
