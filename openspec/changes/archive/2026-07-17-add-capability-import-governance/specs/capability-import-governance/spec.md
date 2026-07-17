# Capability Import Governance

## NEW Requirements

### Requirement: Compatibility checks SHALL be shared across capability import paths

The system SHALL compute a shared compatibility matrix for skill bundle import
and industry pack installation.

#### Scenario: Operator inspects a candidate capability

- **WHEN** the operator opens the import or install review surface
- **THEN** the system shows capability family, source id, source version, target
  org, target role, and compatibility result
- **AND** the review does not require a separate runtime to compute the verdict.

### Requirement: Permission review SHALL gate capability mutation

The system SHALL require an explicit permission summary before importing or
installing a capability.

#### Scenario: A viewer attempts mutation

- **WHEN** a user without the required role submits a skill import or pack
  install
- **THEN** the request is rejected before mutation
- **AND** the response explains which permission or role constraint failed.

### Requirement: Provenance SHALL be retained for imported capability material

The system SHALL retain provenance, version, and rollback references for any
successful capability mutation.

#### Scenario: A skill bundle is imported

- **WHEN** the import succeeds
- **THEN** the response includes source references, version references, and
  rollback metadata
- **AND** the existing registry remains the source of truth.

### Requirement: Unsupported external sources SHALL remain blocked by default

The system SHALL keep external or unsupported capability sources hidden or
blocked by default-off gates in the first POC.

#### Scenario: An external source is offered

- **WHEN** a request targets an unsupported or external source
- **THEN** the request is rejected or hidden by the default-off gate
- **AND** only the trusted registry or built-in catalog is available.

### Requirement: No parallel runtime SHALL be introduced

The system SHALL not introduce a new capability runtime, marketplace, or
arbitrary code execution layer.

#### Scenario: Capability review completes

- **WHEN** the user approves a compatible capability
- **THEN** the existing skill registry or industry pack service performs the
  mutation
- **AND** no new executor or distribution layer is added.
