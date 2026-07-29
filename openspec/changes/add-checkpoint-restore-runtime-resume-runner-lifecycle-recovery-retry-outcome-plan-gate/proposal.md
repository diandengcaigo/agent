# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Retry Outcome Plan Gate

## Why

Retry lifecycle completion verification proves the retry run ended with evidence, but AgentHub still needs a read-only outcome planning gate before operators archive success evidence or open a second manual recovery path. The gate must classify the retry terminal outcome and recommend the next human-visible path without performing another retry, requeue, lease mutation, event write, or LangGraph call.

## What Changes

- Add a lifecycle recovery retry outcome plan DTO.
- Add a read-only service and GET API route for retry outcome planning.
- Project retry outcome plan ready/blocked state into `/agentops/graphs`.
- Classify successful retry outcomes as archive evidence plans.
- Classify failed, aborted, or cancelled retry outcomes as manual recovery review plans requiring human approval before any additional retry.
- Keep AgentRunner retry, runner queue mutation, task/worker lease mutation, LangGraph calls, and event/outbox writes forbidden during planning.

## Impact

- Separates retry terminal evidence from the operator decision that follows it.
- Gives successful retry paths a visible archive plan instead of leaving the recovery chain open-ended.
- Keeps failed retry paths explicit and human-gated before any further recovery work.
