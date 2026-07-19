## ADDED Requirements

### Requirement: Runner scheduler projection SHALL be inspectable

AgentHub SHALL expose a read-only runner scheduler projection that explains current runner capacity, active leases, schedulable tasks, candidate fit, recommended runner, and next action without mutating task or lease state.

#### Scenario: Operator opens scheduler
- **WHEN** the operator opens `/workers/scheduler`
- **THEN** the page displays scheduler summary, task queue, candidate scores, and recommendation reasons.

#### Scenario: API returns scheduler snapshot
- **WHEN** `GET /api/workers/scheduler` is called
- **THEN** the response includes a typed scheduler snapshot built from existing worker, lease, and project task rows.

### Requirement: Runner scheduler projection SHALL remain read-only

The first runner scheduler slice SHALL NOT claim tasks, release leases, preempt work, start remote runners, or invoke Autopilot repair.

#### Scenario: Scheduler evaluates candidates
- **WHEN** the scheduler ranks worker candidates
- **THEN** it returns scores and reasons only
- **AND** no worker lease, project task, dispatch task, or run row is modified.
