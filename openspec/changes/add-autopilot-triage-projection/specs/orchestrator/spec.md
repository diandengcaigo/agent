## ADDED Requirements

### Requirement: Autopilot triage projection SHALL classify recovery candidates

AgentHub SHALL expose a read-only Autopilot triage projection that classifies failed tasks, expired leases, failed runs, and failed tools before any automated repair is enabled.

#### Scenario: Operator opens Autopilot triage
- **WHEN** the operator opens `/autopilot`
- **THEN** the page shows issue counts, risk levels, recommended recovery strategies, evidence, and next actions.

#### Scenario: API returns triage snapshot
- **WHEN** `GET /api/autopilot` is called
- **THEN** the response includes a typed triage snapshot built from existing persisted rows.

### Requirement: Autopilot triage SHALL remain read-only

The first Autopilot slice SHALL NOT patch code, retry runs, release leases, requeue tasks, or execute tools.

#### Scenario: Autopilot suggests a recovery strategy
- **WHEN** an issue is classified
- **THEN** AgentHub returns a strategy and next action only
- **AND** no project task, worker lease, agent run, tool invocation, or file is modified.
