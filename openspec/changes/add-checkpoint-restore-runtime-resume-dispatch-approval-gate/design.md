# Design

## First Principles Boundary

Actual runtime dispatch is the first step that can transfer control to AgentRunner and mutate queue or lease ownership. A human approval gate must therefore be a pure authorization record over an already-ready dispatch dry-run. It must not dispatch the runner, enqueue work, release leases, write the future dispatch event, or invoke LangGraph.

## Inputs

- `CheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun`
- `requestedBy` and optional `reason`
- Existing project approvals for idempotent reuse

## Output

The DTO reports:

- `approvalStatus`: the `project_approvals.status` for the dispatch approval.
- `dispatchDryRunId` and `dispatchIdempotencyKey`: the exact dry-run evidence being authorized.
- Runtime lineage: execution plan, checkpoint restore decision, resume approval, and checkpoint ids.
- `executionPolicy`: fixed to `checkpoint_restore_runtime_resume_dispatch_approval_only_no_runner_dispatch`.

## Non-Goals

- Do not dispatch AgentRunner.
- Do not enqueue runner work.
- Do not write the future dispatch event.
- Do not release, mutate, or create task or worker leases.
- Do not call LangGraph.
- Do not create approval when the dry-run is blocked.
