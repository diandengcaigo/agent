# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Execution Plan Gate

## Why

The recovery approval gate intentionally stops at human authorization. AgentHub still needs a read-only gate that turns an approved manual recovery approval into a deterministic recovery execution plan before any runner retry, queue mutation, lease mutation, outbox write, or LangGraph call can be considered.

## What Changes

- Add a checkpoint restore runtime resume runner lifecycle recovery execution plan DTO.
- Add a read-only service and GET API that requires an approved recovery approval before reporting `ready`.
- Project recovery execution plan ready/blocked state into `/agentops/graphs`.
- Keep all runtime side effects forbidden in this gate: no runner retry, no requeue, no lease mutation, no project event/outbox write, and no LangGraph execution.

## Impact

- Gives operators a deterministic recovery execution idempotency key and planned recovery write order before the future mutation gate.
- Keeps failed runner recovery split into approval, execution planning, and later explicit mutation gates.
