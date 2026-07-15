# Spec: federated-usage-metering-cost-attribution

## Requirements

### Requirement: Cost boundary surface

The system SHALL expose a federated cost boundary surface that projects usage,
budget, attribution, and dispute-ready lineage from approved execution
records.

#### Scenario: Organization-scoped cost view

- **WHEN** a user opens the cost surface
- **THEN** the surface loads the active organization context
- **AND** it does not mix unrelated organizations into the same result set.

### Requirement: Usage events are bound to execution records

The system SHALL project usage events from approved WP3 execution records and
shall bind each usage event to the underlying execution, caller organization,
provider organization, partner, capability, and evidence references.

#### Scenario: Usage event detail is displayed

- **WHEN** a user opens a usage event detail view
- **THEN** the view shows the execution binding, the usage quantity, the budget
  reference, and the evidence reference.

### Requirement: Budget decisions remain visible

The system SHALL project budget decisions for the bound execution records and
shall show whether the usage was within budget, near budget, or blocked by
policy.

#### Scenario: Budget boundary is reviewed

- **WHEN** a user opens a budget decision view
- **THEN** the view shows the decision, the budget reference, and the recorded
  amount
- **AND** it does not create a new budget runtime.

### Requirement: Cost attribution is explicit

The system SHALL attribute cost to the caller organization, provider
organization, partner id, capability id, and capability version using the
approved attribution rule.

#### Scenario: Cost attribution is displayed

- **WHEN** a user opens a cost attribution record
- **THEN** the view shows the attributed amount and the attribution rule
- **AND** it does not expose secrets or settlement behavior.

### Requirement: Dispute-ready lineage is verifiable

The system SHALL project lineage that links usage, execution, artifact, and
evidence references so disputes can be reviewed without reconstructing a
separate runtime.

#### Scenario: Lineage is reviewed

- **WHEN** a customer auditor opens the lineage view
- **THEN** the lineage is traceable
- **AND** it does not expose a raw copy of sensitive input.

### Requirement: Existing cost and commercialization surfaces remain authoritative

The system SHALL reuse existing V8 Commercialization and V8 Cost surfaces as
the source of truth for budget and cost-related data.

#### Scenario: Existing cost sources are reused

- **WHEN** the cost surface is rendered
- **THEN** the source records come from the existing commercialization and cost
  boundaries
- **AND** the system does not create a second cost ledger.

### Requirement: Organization isolation is enforced

The system SHALL enforce organization isolation and permission checks on the
cost surface and API routes.

#### Scenario: Unauthorized access is blocked

- **WHEN** a user from another organization requests cost data
- **THEN** the request is rejected or hidden according to the existing auth
  behavior.

### Requirement: No new runtime or commerce system

The system SHALL NOT introduce a new metering runtime, cost runtime,
settlement system, reputation system, or payment system in WP4.

#### Scenario: Unscoped commercial action is rejected

- **WHEN** a user attempts to settle, pay, or update reputation in WP4
- **THEN** the request is rejected or hidden
- **AND** no commerce runtime is created.

