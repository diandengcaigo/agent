## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Dispatch Approval Gate

AgentHub MUST expose a human approval gate that can be requested only after checkpoint restore runtime resume dispatch dry-run is ready.

#### Scenario: Request approval from ready dispatch dry-run

- **GIVEN** the dispatch dry-run returns `status: "ready"`
- **AND** the dry-run includes a dispatch idempotency key, runtime execution plan, checkpoint restore decision, resume approval, and checkpoint id
- **WHEN** dispatch approval is requested
- **THEN** the service creates or reuses a `project_approvals` row for `checkpoint_restore_runtime_resume_dispatch_approval`
- **AND** the response includes the approval id, approval status, dispatch dry-run id, dispatch idempotency key, and runtime lineage ids
- **AND** the response sets `executionPolicy` to `checkpoint_restore_runtime_resume_dispatch_approval_only_no_runner_dispatch`

#### Scenario: Block approval when dry-run is blocked

- **GIVEN** the dispatch dry-run is blocked
- **WHEN** dispatch approval is requested
- **THEN** the service rejects the approval request with a blocked dry-run error
- **AND** no approval, project event, outbox row, recovery decision, checkpoint, task, lease, queue, runner, or LangGraph state is mutated

#### Scenario: Project approval status into graph snapshot

- **GIVEN** a dispatch approval exists for the dispatch dry-run idempotency key
- **WHEN** `/agentops/graphs` snapshot is read
- **THEN** graph projection reports `requested` while approval status is `REQUESTED`
- **AND** graph projection reports `approved` while approval status is `APPROVED`
- **AND** ready dry-run without approval reports `none`
- **AND** blocked dry-run without approval reports `blocked`
