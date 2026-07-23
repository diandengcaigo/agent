# Add Checkpoint Resume Write Plan Gate

## Why

The decision schema gate proves `checkpoint_resume` can be represented, but a real adapter still needs a deterministic write plan before it can safely mutate state. The next smallest step is to expose that plan without writing it.

## What Changes

- Add a checkpoint resume write plan DTO derived from the ready decision schema gate.
- Add a read-only service/API projection with idempotency key, recovery decision payload, approval execute sequence, and rollback prerequisites.
- Surface write plan readiness on the graph runtime page and roadmap.
- Keep the slice non-mutating: no recovery decision insert, no approval execute, no checkpoint restore, no runner dispatch.

## Non-Goals

- No real checkpoint resume execution.
- No project task/event/checkpoint mutation.
- No approval `EXECUTED` transition.
- No LangGraph, AgentRunner dispatch replacement, BullMQ/Redis, remote runner execution, or node retry.
