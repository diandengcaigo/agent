# Design

## Boundary

This gate is the first writable step after runner dispatch gate readiness. It records intent for a future controlled runner execution adapter, but it does not call `AgentRunner.run()` and does not enqueue runner work.

## Idempotency

The mutation uses a deterministic key:

`checkpoint.restore.runtime_resume.runner_dispatch_requested:{projectId}:{checkpointId}:{checkpointRestoreDecisionId}:{runtimeExecutionPlanId}:{resumeApprovalId}:{conversationId}:{agentId}:{triggerMessageId}`

The key binds the restored checkpoint lineage to the exact runner inputs. Replays with the same key return `already_applied`; mismatched keys fail before writes.

## Write Model

The mutation writes two rows in one transaction:

- `project_events` with type `checkpoint.restore.runtime_resume.runner_dispatch_requested`
- `project_event_outbox` for `project_replay`

The payload includes runner dispatch gate id, upstream dispatch audit/outbox ids, checkpoint lineage, candidate run args, kill switch confirmation, request-only execution mode, forbidden runtime actions, and execution policy.

## Non-Goals

- No `AgentRunner.run()` call.
- No BullMQ or native dispatch queue enqueue.
- No task or worker lease mutation.
- No LangGraph adapter execution.
