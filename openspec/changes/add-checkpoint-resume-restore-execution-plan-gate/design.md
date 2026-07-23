# Design

## First Principles

State restoration must be planned before it is executed. The plan must identify every state domain it would touch, define an idempotency key, preserve auditability, and make rollback prerequisites explicit.

## Gate Semantics

`CheckpointResumeRestoreExecutionPlan` is read-only and returns `ready` only when restore readiness is ready. It emits:

- deterministic idempotency key based on project, checkpoint, recovery decision, and approval
- write order for future restore execution
- touched domains: checkpoint snapshot, project event cursor, project status/version, runner state, audit evidence
- rollback prerequisites
- human confirmation points

## Explicit Non-Goals

- Do not restore checkpoint state.
- Do not update project, task, approval, event cursor, runner, queue, or runtime state.
- Do not call LangGraph or AgentRunner.

## Reuse

This slice reuses the restore readiness gate, checkpoint resume evidence chain, project recovery snapshot, Zod contracts, and existing Next route/service/test patterns.
