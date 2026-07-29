# Design

## Boundary

This gate is read-only. It does not repair missing evidence and does not wait for runner completion. Its job is to confirm that the execution adapter produced a coherent start state.

## Verification Inputs

- `checkpoint.restore.runtime_resume.runner_execution_started` project event
- `project_event_outbox` row for the execution event
- event payload lineage and candidate run args
- recorded `runId`
- `agent_runs` row for `runId`
- graph projection execution status

## Checks

The gate returns `ready` only when:

- execution-started event exists and has the expected type
- replay outbox exists
- payload includes request evidence, checkpoint lineage, runner args, run id, kill switch, and execution policy
- `agent_runs` row exists and matches conversation, agent, and trigger message lineage
- graph projection reports runner execution `executed`
- BullMQ/native queue, task/worker lease, and LangGraph actions remain forbidden

## Non-Goals

- No runner completion polling.
- No automatic retry or recovery.
- No queue or lease reconciliation.
