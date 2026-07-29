# Design

## First Principles

After planned runtime resume evidence exists, the next safe step is observation, not execution. The system must prove the durable evidence is complete and reflected in graph projection before any real resume gate is considered.

## Contract

`CheckpointResumeCheckpointRestoreRuntimeResumePostMutationVerification` verifies:

- `checkpoint.restore.runtime_resume.planned` audit event presence and type;
- replay outbox presence for the audit event;
- payload fields for dry-run id, execution plan id, checkpoint restore decision id, resume approval id, checkpoint id, and idempotency key;
- graph projection status is `executed`;
- runner dispatch, queue/task/lease mutation, and LangGraph execution remain forbidden.

## Runtime Boundary

This gate is read-only. It does not write repair evidence and does not execute runtime work. A blocked verification returns failed checks and leaves state unchanged.

## UI/API

The GET route returns `{ verification }` for a project and optional approval. `/agentops/graphs` shows aggregate ready/blocked counts and per-graph runtime verify status.
