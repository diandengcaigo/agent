## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Plan Gate

AgentHub MUST expose a read-only recovery plan gate that derives archive or manual recovery steps from checkpoint restore runtime resume runner lifecycle completion verification.

#### Scenario: Plan archive for successful terminal run

- **GIVEN** lifecycle completion verification is ready
- **AND** the terminal outcome is `complete` or `finalized`
- **WHEN** lifecycle recovery planning is requested
- **THEN** the service returns `status: "ready"` and `planKind: "archive_success"`
- **AND** the plan includes output evidence preservation and replay audit readability steps
- **AND** no AgentRunner retry, queue enqueue, task/worker lease mutation, project event write, outbox write, or LangGraph execution occurs

#### Scenario: Plan manual recovery for failed terminal run

- **GIVEN** lifecycle completion verification is ready
- **AND** `recoveryRequired` is true
- **WHEN** lifecycle recovery planning is requested
- **THEN** the service returns `status: "ready"` and `planKind: "manual_recovery"`
- **AND** the plan requires human approval before any future retry
- **AND** the service does not retry or requeue automatically

#### Scenario: Block recovery planning before lifecycle completion is ready

- **GIVEN** lifecycle completion verification is blocked
- **WHEN** lifecycle recovery planning is requested
- **THEN** the service returns `status: "blocked"` with failed checks
- **AND** no AgentRunner retry, queue enqueue, task/worker lease mutation, project event write, outbox write, or LangGraph execution occurs

#### Scenario: Project recovery plan status into graph snapshot

- **GIVEN** lifecycle completion projection is ready
- **WHEN** `/agentops/graphs` snapshot is read
- **THEN** graph projection reports lifecycle recovery plan `ready`
- **AND** otherwise graph projection reports lifecycle recovery plan `blocked`
