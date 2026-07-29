# Design

## First Principles Boundary

The first durable write after dispatch approval must still not transfer control to AgentRunner. It can only record that a human-approved dispatch intent exists, using the deterministic dispatch idempotency key from the dry-run. This keeps replay/audit evidence durable while preserving a separate future gate for actual runner dispatch.

## Inputs

- Approved `CheckpointResumeCheckpointRestoreRuntimeResumeDispatchApprovalRecord`
- Rechecked ready `CheckpointResumeCheckpointRestoreRuntimeResumeDispatchDryRun`
- `expectedIdempotencyKey`
- `executedBy` and optional `reason`

## Output

The DTO reports:

- `status`: `executed` for a new intent write or `already_applied` for the same idempotency key.
- `auditEventId` and `outboxId`: evidence for the dispatch-requested intent.
- Runtime lineage: dispatch approval, dry-run, execution plan, checkpoint restore decision, resume approval, and checkpoint ids.
- `killSwitchRequired`: always true.
- `executionPolicy`: fixed to `checkpoint_restore_runtime_resume_dispatch_mutation_intent_only_no_runner_dispatch`.

## Non-Goals

- Do not dispatch AgentRunner.
- Do not enqueue runner work.
- Do not create, release, or mutate task or worker leases.
- Do not mark tasks resumed.
- Do not call LangGraph.
- Do not mark the approval executed; approval consumption remains a later actual-dispatch gate decision.
