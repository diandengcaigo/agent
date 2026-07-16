# Customer Validation and Network Operations

## Requirements

### Requirement: Validation review surface

The system SHALL expose a canonical V9 customer validation surface for
partner onboarding feedback, capability adoption feedback, execution evidence
review, cost / usage feedback, renewal signal collection, and network
operations summaries.

The surface SHALL present validation evidence derived from the frozen WP1-WP5
evidence chain.

#### Scenario: Operator opens customer validation review

- **WHEN** the user navigates to the validation review surface
- **THEN** the app shows validation evidence from the existing evidence chain
- **AND** the same surface exposes partner onboarding and capability adoption
  feedback
- **AND** the surface remains read-first until a governed validation action is
  explicitly supported.

### Requirement: Org and partner scoping

Validation records SHALL remain org-scoped and partner-aware.

Review actions SHALL respect existing authorization and role checks.

#### Scenario: User opens an org-scoped validation view

- **WHEN** the user opens validation data for an organization
- **THEN** the app only shows records visible to that organization
- **AND** cross-organization records remain hidden unless explicitly allowed by
  policy.

### Requirement: Evidence and lineage

Validation review actions SHALL retain evidence references that connect the
surface back to the underlying WP1-WP5 evidence and the V9 validation ledger.

Validation state changes SHALL remain traceable to the source records and the
operator action that triggered them.

#### Scenario: Validation evidence is inspected

- **WHEN** a validation record is opened
- **THEN** the app shows the partner, capability, execution, cost, usage, and
  renewal references that produced it
- **AND** dispute or adjustment evidence remains linked to the same record
  chain.

### Requirement: Controlled review actions

The system SHALL allow controlled creation or update of validation review state
when the runtime permits it.

The system SHALL reject unsupported or unauthorized validation actions.

#### Scenario: Unsupported validation action is attempted

- **WHEN** a user attempts a payment, bank, invoice, tax, or marketplace
  action in WP6
- **THEN** the app rejects the action
- **AND** it does not create hidden state or side effects
- **AND** the rejection remains auditable.

### Requirement: Reuse and boundaries

The system SHALL reuse the WP1 partner and capability evidence, the WP2
supply-chain evidence, the WP3 execution and evidence exchange, the WP4 usage
metering and cost attribution, the WP5 settlement, reputation, renewal, and
lifecycle feedback, the audit / evidence lineage, the organization / RBAC /
RLS controls, and the validation ledger.

The system SHALL NOT introduce a new payment processor, bank interface,
invoicing engine, tax engine, marketplace, validation runtime, or separate
network operations runtime.

The system SHALL NOT backport WP6 logic into V7 maintenance.

#### Scenario: Reviewer asks for a marketplace path

- **WHEN** a reviewer requests open marketplace behavior or automatic
  settlement in WP6
- **THEN** the system refuses
- **AND** the boundary remains limited to customer validation evidence and
  network operations summaries.

