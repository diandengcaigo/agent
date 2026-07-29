# Design

## First Principles

Runtime resume is a high-risk boundary because it reopens execution after checkpoint restore. The smallest safe next step is not execution; it is a deterministic simulation that answers three questions from current durable state:

- Is the previous runtime resume execution plan ready?
- Would the future mutation write only bounded audit/outbox evidence?
- Is every actual runtime side effect still forbidden?

## Contract

`CheckpointResumeCheckpointRestoreRuntimeResumeDryRun` is derived from the runtime resume execution plan plus existing project events. It exposes:

- plan identity and status;
- checkpoint restore decision, resume approval, checkpoint id, and deterministic idempotency key;
- duplicate event id when the future runtime resume idempotency key already exists;
- expected writes for audit event, outbox, runner dispatch, runner queue, task lease, and LangGraph domains;
- simulation checks and forbidden runtime actions.

## Runtime Boundary

The service is read-only. Ready state allows only future audit/outbox expected write counts in the DTO. Actual database writes remain zero, and runtime domains must continue to report zero expected writes.

## UI/API

The GET route returns `{ dryRun }` for the requested project and optional approval. `/agentops/graphs` shows aggregate ready/blocked counts and per-graph dry-run status so operators can see whether the future mutation adapter is eligible.
