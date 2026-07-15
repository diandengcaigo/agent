# Partner Settlement, Reputation, and Renewal

## Requirements

### Settlement review surface

The system SHALL expose a canonical V9 commercial review surface for settlement
drafts, reputation / renewal signals, and lifecycle feedback.

The surface SHALL present settlement draft state derived from verified usage,
cost attribution, and commercial evidence.

#### Scenario: Operator opens commercial review

- **WHEN** the user navigates to the settlement review surface
- **THEN** the app shows settlement draft evidence from the existing commercial
  sources
- **AND** the same surface exposes reputation / renewal signals
- **AND** the surface remains read-first until a governed review action is
  explicitly supported.

### Org and partner scoping

Commercial records SHALL remain org-scoped and partner-aware.

Review actions SHALL respect existing authorization and role checks.

#### Scenario: User opens an org-scoped settlement view

- **WHEN** the user opens settlement data for an organization
- **THEN** the app only shows records visible to that organization
- **AND** cross-organization records remain hidden unless explicitly allowed by
  policy.

### Evidence and lineage

Commercial review actions SHALL retain evidence references that connect the
surface back to the underlying WP4 usage and cost evidence and the V8
commercial records.

Commercial state changes SHALL remain traceable to the source records and the
operator action that triggered them.

#### Scenario: Settlement draft is inspected

- **WHEN** a settlement draft is opened
- **THEN** the app shows the usage, cost, budget, and commercial lineage that
  produced it
- **AND** dispute or adjustment evidence remains linked to the same record
  chain.

### Controlled review actions

The system SHALL allow controlled creation or update of settlement review state
when the runtime permits it.

The system SHALL reject unsupported or unauthorized commercial actions.

#### Scenario: Unsupported commercial action is attempted

- **WHEN** a user attempts a payment, bank, invoice, or tax action in WP5
- **THEN** the app rejects the action
- **AND** it does not create hidden state or side effects
- **AND** the rejection remains auditable.

### Reuse and boundaries

The system SHALL reuse the WP4 usage metering and cost attribution evidence,
the V8 Commercialization records, the audit / evidence lineage, and the
organization / RBAC / RLS controls.

The system SHALL NOT introduce a new payment processor, bank interface,
invoicing engine, tax engine, marketplace, or separate finance runtime.

The system SHALL NOT backport WP5 logic into V7 maintenance.

#### Scenario: Reviewer asks for a payment path

- **WHEN** a reviewer requests automatic payment or settlement clearing
- **THEN** the system refuses
- **AND** the boundary remains limited to reviewable settlement drafts and
  reputation / renewal signals.

