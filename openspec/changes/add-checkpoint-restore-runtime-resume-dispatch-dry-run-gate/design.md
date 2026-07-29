# Design

## First Principles Boundary

Actual runtime resume dispatch can change queue state, runner state, task leases, and worker ownership. A dry-run must therefore be the last read-only simulation before any future mutation gate. It checks that the execution gate is ready, derives a deterministic dispatch idempotency key, detects duplicate dispatch evidence, rechecks active leases, and requires a kill switch.

## Inputs

- `CheckpointResumeCheckpointRestoreRuntimeResumeExecutionGate`
- Current project tasks for active task leases
- Current worker leases
- Project events for duplicate future dispatch idempotency

## Output

The DTO reports:

- `status`: `ready` only when the execution gate is ready, no duplicate dispatch event exists, and no active leases block dispatch.
- `expectedEffects`: simulated effects for runner dispatch, runner queue, task lease, worker lease, project event, and LangGraph.
- `killSwitchRequired`: always true.
- `executionPolicy`: fixed to `checkpoint_restore_runtime_resume_dispatch_dry_run_only_no_runner_dispatch`.

## Non-Goals

- Do not dispatch AgentRunner.
- Do not enqueue runner work.
- Do not release or mutate leases.
- Do not mark tasks resumed.
- Do not call LangGraph.
- Do not write audit, repair, or dispatch events.
