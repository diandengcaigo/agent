## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Dispatch Execution Adapter Gate

AgentHub MUST expose a guarded execution adapter that starts exactly one runner from verified checkpoint restore runtime resume runner dispatch request evidence.

#### Scenario: Start AgentRunner from request evidence

- **GIVEN** runner dispatch request evidence exists
- **AND** the caller supplies the deterministic runner execution idempotency key
- **AND** the caller sets `confirmRunnerExecution` to `true`
- **WHEN** runner dispatch execution adapter is executed
- **THEN** the service calls `AgentRunner.run()` with the request candidate run args
- **AND** the service records the returned run id
- **AND** the service writes one `checkpoint.restore.runtime_resume.runner_execution_started` project event
- **AND** the service writes one `project_replay` outbox row
- **AND** the response sets `executionPolicy` to `checkpoint_restore_runtime_resume_runner_dispatch_execution_adapter_agentrunner_run_only`
- **AND** no BullMQ/native queue enqueue, task/worker lease mutation, or LangGraph execution occurs

#### Scenario: Replay existing runner execution idempotently

- **GIVEN** a runner execution started event already exists with the expected idempotency key
- **WHEN** runner dispatch execution adapter is executed again
- **THEN** the service returns `status: "already_applied"`
- **AND** the service returns the existing run id
- **AND** no additional runner call, project event, outbox row, queue enqueue, or lease mutation occurs

#### Scenario: Reject unsafe runner execution

- **GIVEN** request evidence is missing, the kill switch is absent, or the supplied idempotency key does not match
- **WHEN** runner dispatch execution adapter is executed
- **THEN** the service rejects the request before calling `AgentRunner.run()`
- **AND** no project event, outbox row, queue enqueue, or lease mutation occurs

#### Scenario: Project runner execution status into graph snapshot

- **GIVEN** runner dispatch request evidence exists and no runner execution event exists
- **WHEN** `/agentops/graphs` snapshot is read
- **THEN** graph projection reports runner dispatch execution `ready`
- **AND** after execution evidence exists graph projection reports runner dispatch execution `executed`
- **AND** otherwise graph projection reports runner dispatch execution `blocked`
