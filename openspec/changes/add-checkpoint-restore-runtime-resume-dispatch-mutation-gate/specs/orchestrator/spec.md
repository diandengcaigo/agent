## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Dispatch Mutation Gate

AgentHub MUST expose a controlled dispatch mutation gate that records dispatch intent only after checkpoint restore runtime resume dispatch approval is approved.

#### Scenario: Execute dispatch intent from approved dispatch approval

- **GIVEN** a dispatch approval exists with `approvalStatus: "APPROVED"`
- **AND** the referenced dispatch dry-run still returns `status: "ready"`
- **AND** the supplied `expectedIdempotencyKey` matches the dry-run dispatch idempotency key
- **WHEN** dispatch mutation is executed
- **THEN** the service appends one `checkpoint.restore.runtime_resume.dispatch_requested` project event
- **AND** the service enqueues one project replay outbox row for that event
- **AND** the response includes dispatch approval, dry-run, runtime execution plan, checkpoint restore decision, resume approval, and checkpoint lineage
- **AND** the response sets `executionPolicy` to `checkpoint_restore_runtime_resume_dispatch_mutation_intent_only_no_runner_dispatch`
- **AND** `killSwitchRequired` is true

#### Scenario: Idempotent dispatch intent

- **GIVEN** a project event already uses the dispatch idempotency key
- **WHEN** dispatch mutation is executed again with the same idempotency key
- **THEN** the service returns `status: "already_applied"`
- **AND** no additional project event, outbox row, approval, recovery decision, checkpoint, task, lease, queue, runner, or LangGraph state is mutated

#### Scenario: Block mutation without approved dispatch approval

- **GIVEN** the dispatch approval is missing or not `APPROVED`
- **WHEN** dispatch mutation is executed
- **THEN** the service rejects the mutation as not executable
- **AND** no project event, outbox row, approval, recovery decision, checkpoint, task, lease, queue, runner, or LangGraph state is mutated

#### Scenario: Project dispatch mutation status into graph snapshot

- **GIVEN** dispatch approval is approved and no dispatch-requested event exists
- **WHEN** `/agentops/graphs` snapshot is read
- **THEN** graph projection reports dispatch mutation `ready`
- **AND** once the dispatch-requested event exists, graph projection reports dispatch mutation `executed`
- **AND** otherwise graph projection reports dispatch mutation `blocked`
