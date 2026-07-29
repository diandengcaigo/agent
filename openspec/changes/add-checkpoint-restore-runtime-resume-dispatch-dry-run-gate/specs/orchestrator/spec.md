## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Dispatch Dry-Run Gate

AgentHub MUST expose a read-only dispatch dry-run after checkpoint restore runtime resume execution gate is ready.

#### Scenario: Ready dry-run from ready execution gate

- **GIVEN** the runtime resume execution gate is ready
- **AND** no future dispatch event already uses the deterministic dispatch idempotency key
- **AND** no active task or worker lease blocks dispatch
- **WHEN** the dispatch dry-run is requested
- **THEN** the service returns `status: "ready"`
- **AND** the response includes simulated runner dispatch, runner queue, project event, task lease, worker lease, and LangGraph effects
- **AND** `killSwitchRequired` is true
- **AND** the response sets `executionPolicy` to `checkpoint_restore_runtime_resume_dispatch_dry_run_only_no_runner_dispatch`

#### Scenario: Blocked dry-run before execution gate

- **GIVEN** the runtime resume execution gate is blocked
- **WHEN** the dispatch dry-run is requested
- **THEN** the service returns `status: "blocked"`
- **AND** the failed checks describe the blocked execution gate or missing idempotency evidence
- **AND** no project event, outbox row, recovery decision, approval, checkpoint, task, lease, queue, runner, or LangGraph state is mutated

#### Scenario: Duplicate dispatch idempotency blocks dry-run

- **GIVEN** a project event already uses the future dispatch idempotency key
- **WHEN** the dispatch dry-run is requested
- **THEN** the service returns `status: "blocked"`
- **AND** the duplicate event id is included
- **AND** the service still performs no runner dispatch and writes no repair event
