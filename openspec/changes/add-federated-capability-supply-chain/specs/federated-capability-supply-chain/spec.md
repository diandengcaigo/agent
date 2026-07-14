# Federated Capability Supply Chain

## Requirements

### Federated supply-chain surface

The system SHALL expose `/v9/supply-chain` as the canonical V9 surface for the
federated capability supply chain projection.

The surface SHALL present skill and industry pack state from the existing
runtime registries.

### Source of truth separation

The system SHALL keep the existing skill registry and industry pack registry as
the source of truth.

The V9 surface SHALL remain a projection and SHALL NOT create a second master
data store.

### Partner and provenance projection

The system SHALL project partner identity, source references, version
references, provenance, and lifecycle state into a combined supply-chain view.

The surface SHALL preserve lineage back to the source records that produced the
projection.

### Eligibility and lifecycle

The system SHALL expose publish, review, install, and invoke eligibility as
projections only.

The system SHALL surface lifecycle states such as `DRAFT`, `UNDER_REVIEW`,
`APPROVED`, `PUBLISHED`, `SUSPENDED`, `DEPRECATED`, and `REVOKED`.

The system SHALL NOT treat approval as automatic publication.

### Access control

The system SHALL keep supply-chain actions within existing auth, RBAC, and
organization isolation boundaries.

Unauthorized requests SHALL be rejected by the existing authorization path.

### No parallel runtime

The system SHALL NOT introduce a new skill runtime, industry pack runtime,
installation runtime, approval runtime, artifact runtime, or marketplace in
the first POC.

#### Scenario: Operator opens the supply-chain surface

- **WHEN** an authorized operator opens `/v9/supply-chain`
- **THEN** the page shows the combined skill and industry pack projection
- **AND** it does not introduce a separate execution or install runtime.

#### Scenario: Source record is revoked

- **WHEN** the upstream source record is revoked or suspended
- **THEN** the supply-chain projection reflects the controlled status
- **AND** the page does not expose an unapproved install or invoke path.
