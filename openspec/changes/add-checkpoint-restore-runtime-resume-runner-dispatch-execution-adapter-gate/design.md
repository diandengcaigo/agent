# Design

## Boundary

This gate is the first slice that can start a real AgentHub runner. It does not introduce a new queue, lease model, or graph executor. It reuses the existing `AgentRunner.run(args)` entry point and records append-only evidence after a run id is returned.

## Idempotency

The mutation uses a deterministic key:

`checkpoint.restore.runtime_resume.runner_execution_started:{runnerDispatchRequestIdempotencyKey}`

Duplicate execution requests with the same key return `already_applied` and do not call the runner again.

## Executor Boundary

The service accepts an optional injected executor for tests. The production route uses the default executor, which dynamically imports `AgentRunner` and calls `AgentRunner.run(candidateRunArgs)`.

## Write Model

After the executor returns a run id, the service writes two rows in one transaction:

- `project_events` with type `checkpoint.restore.runtime_resume.runner_execution_started`
- `project_event_outbox` for `project_replay`

The event payload includes request evidence ids, checkpoint lineage, runner args, run id, kill switch confirmation, execution mode, forbidden runtime actions, and execution policy.

## Non-Goals

- No BullMQ or native dispatch queue enqueue.
- No task or worker lease mutation.
- No LangGraph adapter execution.
- No waiting for runner completion in the API response.
