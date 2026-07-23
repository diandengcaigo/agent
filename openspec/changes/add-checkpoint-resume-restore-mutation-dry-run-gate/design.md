# Design

## First Principles

A restore mutation changes durable project state. Before executing it, the system must prove what would be written, whether the idempotency key is already used, whether event cursors would regress, and whether rollback prerequisites cover the mutation.

## Gate Semantics

`CheckpointResumeRestoreMutationDryRun` is read-only and returns `ready` only when the restore execution plan is ready and all simulated mutation checks pass.

It emits:

- the restore execution plan id and idempotency key
- duplicate idempotency evidence, if present
- cursor delta and cursor regression status
- impact rows for checkpoint snapshot, project event cursor, project status/version, audit evidence, rollback coverage, and runner state
- forbidden runtime actions

## Explicit Non-Goals

- Do not restore checkpoint state.
- Do not write project events, recovery decisions, tasks, approvals, runner leases, queues, or runtime tables.
- Do not call LangGraph or AgentRunner.

## Reuse

This slice reuses the restore execution plan gate, existing project events/idempotency evidence, Zod contracts, and the current Next route/service/test pattern.
