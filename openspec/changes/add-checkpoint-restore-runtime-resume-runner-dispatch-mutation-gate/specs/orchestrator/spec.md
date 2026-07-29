## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Dispatch Mutation Gate

AgentHub MUST expose a guarded mutation that records a durable runner dispatch request only after checkpoint restore runtime resume runner dispatch gate is ready.

#### Scenario: Record runner dispatch request evidence

- **GIVEN** runner dispatch gate is ready
- **AND** the caller supplies the deterministic runner dispatch idempotency key
- **AND** the caller sets `confirmRunnerDispatch` to `true`
- **WHEN** runner dispatch mutation is executed
- **THEN** the service writes one `checkpoint.restore.runtime_resume.runner_dispatch_requested` project event
- **AND** the service writes one `project_replay` outbox row
- **AND** the response returns `status: "executed"`, candidate run args, and lineage ids
- **AND** the response sets `executionPolicy` to `checkpoint_restore_runtime_resume_runner_dispatch_mutation_request_only_no_agentrunner_call`
- **AND** no AgentRunner call, BullMQ/native queue enqueue, task/worker lease mutation, or LangGraph execution occurs

#### Scenario: Replay existing runner dispatch request idempotently

- **GIVEN** a runner dispatch request event already exists with the expected idempotency key
- **WHEN** runner dispatch mutation is executed again
- **THEN** the service returns `status: "already_applied"`
- **AND** no additional project event, outbox row, AgentRunner call, queue enqueue, or lease mutation occurs

#### Scenario: Reject unsafe runner dispatch mutation

- **GIVEN** runner dispatch gate is blocked, the kill switch is absent, or the supplied idempotency key does not match
- **WHEN** runner dispatch mutation is executed
- **THEN** the service rejects the request before writes
- **AND** no project event, outbox row, AgentRunner call, queue enqueue, or lease mutation occurs

#### Scenario: Project runner dispatch mutation status into graph snapshot

- **GIVEN** runner dispatch gate is ready and no request event exists
- **WHEN** `/agentops/graphs` snapshot is read
- **THEN** graph projection reports runner dispatch mutation `ready`
- **AND** after request evidence exists graph projection reports runner dispatch mutation `executed`
- **AND** otherwise graph projection reports runner dispatch mutation `blocked`
