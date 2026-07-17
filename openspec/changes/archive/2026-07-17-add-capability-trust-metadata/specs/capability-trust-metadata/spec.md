# Capability Trust Metadata

## Requirements

### Capability trust projection

The system SHALL expose capability trust metadata in the V9 capability
projection surfaces.

The capability projection SHALL surface publisher, issuer, digest, verification
status, revocation status, evidence refs, and version trust chain as read-only
metadata.

The projection SHALL keep those fields attached to the existing capability
records rather than creating a new capability registry.

### Directory and supply-chain surfaces

The system SHALL expose the capability trust metadata in `/v9/supply-chain`
and `/v9/directory` wherever capability detail is rendered.

The surfaces SHALL remain org-scoped and SHALL continue to use the existing
feature-flag and authorization boundaries.

### Source of truth separation

The system SHALL keep the existing skill registry, industry pack registry,
federation trust records, and trusted marketplace conventions as the source of
truth.

The V9 projection SHALL NOT become the source of truth for trust metadata.

### Read-only trust bundle

The system SHALL present missing trust metadata as `not declared` or an
equivalent read-only placeholder.

The system SHALL surface revoked or unverifiable capability records as
controlled warnings without introducing a mutation flow.

### No parallel runtime

The system SHALL NOT introduce a new runtime, signing service, marketplace, or
publish / install / invoke flow.

#### Scenario: Operator inspects capability trust metadata

- **WHEN** an authorized operator opens a capability detail view
- **THEN** the page shows publisher, issuer, digest, verification status,
  revocation status, evidence refs, and version trust chain
- **AND** the page remains read-only.

#### Scenario: Metadata is incomplete

- **WHEN** a source record does not provide one of the trust bundle fields
- **THEN** the projection shows a non-blocking placeholder
- **AND** it does not fabricate a mutable source of truth.

#### Scenario: Revoked capability stays visible as a warning

- **WHEN** a capability or source version is revoked
- **THEN** the projection surfaces a controlled warning
- **AND** it does not expose a new publish or install path.
