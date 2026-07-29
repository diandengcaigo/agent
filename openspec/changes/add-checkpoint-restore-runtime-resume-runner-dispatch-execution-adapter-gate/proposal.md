# Add Checkpoint Restore Runtime Resume Runner Dispatch Execution Adapter Gate

## Why

Runner dispatch mutation records a durable request, but no runner is started yet. The next safe step is a narrow execution adapter that turns verified request evidence into exactly one `AgentRunner.run()` call under an explicit kill switch and deterministic idempotency.

## What Changes

- Add a checkpoint restore runtime resume runner dispatch execution adapter DTO.
- Add a POST API that requires `confirmRunnerExecution: true` and expected idempotency.
- Verify runner dispatch request evidence before any runner call.
- Call `AgentRunner.run()` through a mockable executor boundary and record the returned run id.
- Record a `checkpoint.restore.runtime_resume.runner_execution_started` project event plus project replay outbox evidence.
- Project runner execution ready/blocked/executed status into `/agentops/graphs`.

## Impact

- No database schema change.
- No new runtime dependency.
- One explicit `AgentRunner.run()` call is allowed after request evidence and kill switch confirmation.
- BullMQ/native queue enqueue, task/worker lease mutation, and LangGraph execution remain forbidden.
