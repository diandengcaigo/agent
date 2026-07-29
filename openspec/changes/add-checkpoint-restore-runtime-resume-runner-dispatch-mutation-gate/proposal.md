# Add Checkpoint Restore Runtime Resume Runner Dispatch Mutation Gate

## Why

Runner dispatch gate proves candidate `AgentRunner.run` inputs are complete, but the first writable handoff still needs an explicit kill switch, deterministic idempotency, and durable audit/outbox evidence before any real runner execution is allowed.

## What Changes

- Add a checkpoint restore runtime resume runner dispatch mutation DTO.
- Add a POST API that requires `confirmRunnerDispatch: true` and expected idempotency.
- Record a `checkpoint.restore.runtime_resume.runner_dispatch_requested` project event plus project replay outbox evidence.
- Project runner dispatch mutation ready/blocked/executed status into `/agentops/graphs`.
- Keep `AgentRunner.run`, BullMQ/native queue enqueue, task/worker lease mutation, and LangGraph execution forbidden in this slice.

## Impact

- No database schema change.
- No new runtime dependency.
- Adds an append-only audit/outbox handoff, but no runner call or queue/lease mutation.
- Adds route/service/schema tests and roadmap evidence.
