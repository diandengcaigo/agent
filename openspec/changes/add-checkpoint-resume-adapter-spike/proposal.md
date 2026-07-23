# Add Checkpoint Resume Adapter Spike

## Why

Replay resume now has an approved-only execution gate, but real checkpoint resume is still intentionally blocked. Before adding a mutating adapter, AgentHub needs a concrete spike that fixes the minimum schema, version, audit, rollback, and runtime-boundary decisions.

## What Changes

- Add a checkpoint resume adapter spike DTO derived from the approved resume execution gate.
- Add a read-only service/API projection that reports adapter readiness, required schema changes, version guard, audit plan, rollback plan, and runtime exclusions.
- Surface the adapter spike state on the graph runtime page and roadmap.
- Keep the spike non-mutating: no checkpoint restore, no approval execute, no recovery decision write, no runner dispatch.

## Non-Goals

- No real `checkpoint_resume` mutation.
- No `project_recovery_decisions` schema migration in this slice.
- No LangGraph adapter, AgentRunner dispatch replacement, BullMQ/Redis dependency, remote runner execution, or node retry.
