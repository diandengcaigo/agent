# Design

## First Principles Boundary

Checkpoint restore post-adapter verification is evidence validation, not runtime resume. The adapter has already written the minimum durable evidence. This gate only reads that evidence and answers whether the chain is coherent enough to proceed to a later, separately gated runtime readiness step.

The verification reads:

- checkpoint restore applied `project_recovery_decisions` row
- `checkpoint.resume.checkpoint_restore.applied` audit event
- `project_event_outbox` row for project replay
- restored projection embedded in both decision and audit payloads
- forbidden runtime action list carried by the audit event

It performs no writes and does not attempt automatic repair when evidence is missing or inconsistent.

## Consistency Checks

The gate returns `ready` only when all required checks pass:

- checkpoint restore applied decision exists
- audit event exists for the deterministic idempotency key
- project replay outbox exists for the audit event
- restored projection contains project version and latest event cursor
- decision and audit restored projection version/cursor match
- AgentRunner dispatch remains forbidden
- queue, task, and lease mutations remain forbidden
- LangGraph adapter execution remains forbidden

Any failed check returns `blocked` with explicit reasons.

## Reuse

This change reuses existing recovery decisions, project events, project outbox, graph runtime projections, Drizzle reads, Zod contracts, and route test patterns. No new storage, queue, workflow engine, or graph runtime dependency is introduced.
