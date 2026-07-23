# Add Checkpoint Resume Decision Schema Gate

## Why

The adapter spike identified that real checkpoint resume needs an explicit `checkpoint_resume` recovery decision action before any mutating adapter can be safe. The current recovery decision schema only supports checkpoint creation, lease release, and failed task requeue.

## What Changes

- Add `checkpoint_resume` to the recovery decision action type boundary.
- Add a read-only schema gate DTO derived from the checkpoint resume adapter spike.
- Add service/API/UI projection that proves the schema gate is ready only after the adapter spike is ready and the recovery decision action is supported.
- Keep this slice non-mutating: no decision insert, no checkpoint restore, no approval execute, no runner dispatch.

## Non-Goals

- No real checkpoint resume execution.
- No approval `EXECUTED` transition.
- No project task/event/checkpoint mutation.
- No LangGraph, AgentRunner dispatch replacement, BullMQ/Redis, remote runner execution, or node retry.
