## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Execution Gate

AgentHub MUST expose a read-only execution gate after checkpoint restore runtime resume planned evidence has passed post-mutation verification.

#### Scenario: Ready gate from verified planned evidence

- **GIVEN** checkpoint restore runtime resume planned evidence exists
- **AND** the planned audit event, replay outbox, payload, and graph projection pass post-mutation verification
- **WHEN** the execution gate is requested
- **THEN** the service returns `status: "ready"`
- **AND** the response includes the runtime dry-run id, runtime execution plan id, checkpoint restore decision id, resume approval id, checkpoint id, idempotency key, audit event id, and outbox id
- **AND** the response sets `allowedRuntimeAction` to `manual_runtime_resume_gate_ready`
- **AND** the response sets `executionPolicy` to `checkpoint_restore_runtime_resume_execution_gate_only_no_runner_dispatch`

#### Scenario: Blocked gate before verification

- **GIVEN** checkpoint restore runtime resume planned evidence is missing or incomplete
- **WHEN** the execution gate is requested
- **THEN** the service returns `status: "blocked"`
- **AND** the failed checks describe the missing planned evidence
- **AND** no project event, outbox row, recovery decision, approval, checkpoint, task, lease, queue, runner, or LangGraph state is mutated

#### Scenario: Runtime execution remains forbidden

- **GIVEN** the execution gate returns ready
- **WHEN** the gate is inspected
- **THEN** AgentRunner dispatch remains forbidden
- **AND** queue mutation, task mutation, lease release, and LangGraph adapter execution remain forbidden
- **AND** the gate does not resume runtime execution by itself
