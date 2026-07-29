# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Outcome Approval Gate

## Why

Retry outcome planning classifies a retry as either archiveable success or manual retry recovery. AgentHub still needs a separate approval gate for the failure path so an operator can explicitly approve continued recovery review after a failed retry attempt. The gate must not authorize automatic second retry, queue mutation, lease mutation, event/outbox writes, or LangGraph execution.

## What Changes

- Add a lifecycle recovery retry outcome approval record DTO.
- Add a POST API route to request retry outcome approval for manual retry recovery plans.
- Project retry outcome approval requested/approved/blocked state into `/agentops/graphs`.
- Reject approval requests for archive-success retry outcomes.
- Keep additional AgentRunner retry, runner queue mutation, task/worker lease mutation, LangGraph calls, and event/outbox writes forbidden during approval.

## Impact

- Makes failed retry follow-up explicitly human-gated.
- Keeps successful retry paths on the archive track without creating unnecessary approvals.
- Preserves separation between approval and any future retry recovery execution gate.
