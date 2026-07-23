# Design

## First Principles

Runtime restore must not start from an intent record alone. It needs a durable checkpoint, a non-regressing event cursor, a compatible project version, and no active runner lease that would race with restored state.

## Gate Semantics

`CheckpointResumeRestoreReadiness` is read-only and returns `ready` only when:

- Post-mutation verification is ready.
- The referenced checkpoint exists and has a snapshot object.
- The checkpoint snapshot exposes `latestEventOrdinal`.
- The current project event cursor is at or after the checkpoint event cursor.
- The checkpoint snapshot project version matches the current project version.
- No project task currently holds an active, non-expired lease.
- A pre-resume checkpoint is present before runtime restore is attempted.

## Explicit Non-Goals

- Do not restore checkpoint state.
- Do not update tasks, approvals, events, recovery decisions, queues, runners, or graph runtime tables.
- Do not call LangGraph or replace AgentRunner dispatch.

## Reuse

This slice reuses the existing project recovery snapshot, project checkpoint table, task lease fields, checkpoint resume post-mutation verification, graph projection, Zod contracts, and Next route pattern.
