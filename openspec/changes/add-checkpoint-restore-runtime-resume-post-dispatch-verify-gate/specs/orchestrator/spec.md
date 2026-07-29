## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Post-Dispatch Verify Gate

AgentHub MUST expose a read-only post-dispatch verification gate that validates checkpoint restore runtime resume dispatch intent evidence before any future runner dispatch gate can start.

#### Scenario: Verify dispatch intent evidence after dispatch mutation

- **GIVEN** a dispatch-requested event exists for the dispatch idempotency key
- **AND** a project replay outbox row exists for that event
- **AND** the event payload includes dispatch approval, dispatch dry-run, runtime execution plan, checkpoint restore decision, resume approval, checkpoint, idempotency key, kill switch, and intent-only policy lineage
- **WHEN** post-dispatch verification is requested
- **THEN** the service returns `status: "ready"`
- **AND** the response sets `executionPolicy` to `checkpoint_restore_runtime_resume_post_dispatch_verify_only_no_runner_dispatch`
- **AND** the response includes audit event and outbox evidence
- **AND** no project event, outbox row, approval, recovery decision, checkpoint, task, lease, queue, runner, or LangGraph state is mutated

#### Scenario: Block verification before dispatch intent exists

- **GIVEN** dispatch approval is approved but no dispatch-requested event exists
- **WHEN** post-dispatch verification is requested
- **THEN** the service returns `status: "blocked"`
- **AND** the blocked reasons include the missing dispatch-requested event and missing replay outbox evidence
- **AND** no project event, outbox row, approval, recovery decision, checkpoint, task, lease, queue, runner, or LangGraph state is mutated

#### Scenario: Project post-dispatch verification status into graph snapshot

- **GIVEN** dispatch mutation evidence exists with a replay outbox row
- **WHEN** `/agentops/graphs` snapshot is read
- **THEN** graph projection reports post-dispatch verification `ready`
- **AND** otherwise graph projection reports post-dispatch verification `blocked`
