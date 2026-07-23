# Add Checkpoint Resume Execution Dry-Run Gate

## Why

The write plan gate produces a deterministic future write plan. Before any mutating checkpoint resume adapter is allowed, AgentHub needs a final dry-run that checks duplicate execution, idempotency, approval version, checkpoint references, and payload completeness.

## What Changes

- Add a checkpoint resume execution dry-run DTO derived from the write plan.
- Add a read-only service/API projection that checks duplicate recovery decisions and simulates future writes.
- Surface dry-run readiness on the graph runtime page and roadmap.
- Keep this slice non-mutating: no recovery decision insert, no approval execute, no checkpoint restore, no runner dispatch.

## Non-Goals

- No real checkpoint resume execution.
- No approval `EXECUTED` transition.
- No project task/event/checkpoint mutation.
- No LangGraph, AgentRunner dispatch replacement, BullMQ/Redis, remote runner execution, or node retry.
