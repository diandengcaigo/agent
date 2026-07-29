# Add Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Post-Mutation Verify Gate

## Why

The lifecycle recovery mutation adapter records manual recovery intent, but the next runtime boundary must not trust that write implicitly. Operators need a read-only verification gate that proves the audit event, replay outbox, graph projection, payload, and forbidden runtime actions still agree before any future retry execution planning.

## What Changes

- Add a checkpoint restore runtime resume runner lifecycle recovery post-mutation verification DTO.
- Add a read-only service and GET API for recovery intent evidence verification.
- Project recovery post-mutation verify ready/blocked state into `/agentops/graphs`.
- Verify recovery audit event, event type, replay outbox, payload completeness, graph projection, and no retry/requeue/lease/LangGraph guarantees.
- Keep the gate read-only: no runner retry, no task requeue, no lease mutation, no repair event, and no LangGraph call.

## Impact

- Turns recovery intent evidence into an explicit, inspectable runtime boundary.
- Preserves separation between manual recovery intent recording and any future recovery retry execution plan.
