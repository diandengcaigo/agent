## ADDED Requirements

### Requirement: Autopilot action gate SHALL expose dry-run recovery candidates

AgentHub SHALL expose a read-only Autopilot action gate that maps triage issues to recovery action candidates with explicit gate decisions before any side effect is enabled.

#### Scenario: Operator opens Autopilot action gate
- **WHEN** the operator opens `/autopilot`
- **THEN** the page shows action candidates, risk, gate decision, side-effect class, target endpoint, evidence, and next step.

#### Scenario: API returns action gate snapshot
- **WHEN** `GET /api/autopilot/actions` is called
- **THEN** the response includes a typed action-gate snapshot derived from the current triage snapshot.

### Requirement: Autopilot action gate SHALL not execute recovery writes

The first action-gate slice SHALL NOT release leases, requeue tasks, retry runs, patch files, invoke tools, or call project recovery POST routes.

#### Scenario: Candidate requires human approval
- **WHEN** a failed project task maps to `requeue_failed_tasks`
- **THEN** AgentHub marks the candidate as `requires_human_approval`
- **AND** returns the project recovery endpoint as a target for manual operation only.

#### Scenario: Candidate lacks safe write path
- **WHEN** a failed run maps to retry behavior
- **THEN** AgentHub marks the candidate as `blocked`
- **AND** explains that an idempotent retry endpoint is required before execution can be enabled.
