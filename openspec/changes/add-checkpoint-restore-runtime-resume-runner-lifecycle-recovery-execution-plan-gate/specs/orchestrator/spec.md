## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Recovery Execution Plan Gate

AgentHub SHALL provide a read-only checkpoint restore runtime resume runner lifecycle recovery execution plan gate after manual recovery approval and before any recovery mutation.

#### Scenario: Approved manual recovery approval produces execution plan
- **GIVEN** lifecycle recovery approval exists with status `APPROVED`
- **AND** the approval references a ready `manual_recovery` recovery plan
- **AND** recovery is required for a linked runner run
- **WHEN** lifecycle recovery execution planning is requested
- **THEN** AgentHub returns `ready`
- **AND** includes a deterministic recovery execution idempotency key
- **AND** includes planned recovery steps and write order for a future mutation gate
- **AND** does not retry the runner, requeue tasks, mutate leases, write project event/outbox rows, or call LangGraph.

#### Scenario: Requested approval blocks execution planning
- **GIVEN** lifecycle recovery approval exists but is not `APPROVED`
- **WHEN** lifecycle recovery execution planning is requested
- **THEN** AgentHub returns `blocked`
- **AND** includes a failed `recovery-approval-approved` check
- **AND** does not perform runtime side effects.

#### Scenario: Graph projection reports execution plan state
- **WHEN** graph runtime gate snapshot is generated
- **THEN** graph projection reports lifecycle recovery execution plan `ready` only when the recovery approval is approved
- **AND** otherwise reports lifecycle recovery execution plan `blocked`.
