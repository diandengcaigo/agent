# Capability Import Governance UI

## NEW Requirements

### Requirement: Skill import UI SHALL show preflight compatibility before mutation

The system SHALL render a preflight summary for skill bundle import before the
mutation request is submitted.

#### Scenario: Operator opens the skill import flow

- **WHEN** the operator prepares a skill bundle import
- **THEN** the UI shows capability family, source id, source version, target
  org, target role, and compatibility status
- **AND** the import action remains visible only after the preflight result is
  understood.

### Requirement: Industry pack UI SHALL show the shared governance matrix

The system SHALL render the same compatibility and permission language on the
industry pack validation and action surfaces.

#### Scenario: Operator opens a pack detail page

- **WHEN** the operator inspects a pack
- **THEN** the page shows the shared governance status, blocked reason, and
  rollback reference
- **AND** the UI uses the same language as the skill import preflight.

### Requirement: Unauthorized mutation SHALL remain visibly blocked in UI

The system SHALL show a blocked state when the current role cannot mutate a
capability.

#### Scenario: Viewer opens an import surface

- **WHEN** a viewer opens the skill import or pack mutation flow
- **THEN** the UI explains that mutation is blocked by role or access
- **AND** the primary mutation action remains disabled or hidden.

### Requirement: External sources SHALL be visibly default-off

The system SHALL show that external capability sources are off by default.

#### Scenario: Operator sees an external source option

- **WHEN** the UI renders an external capability source
- **THEN** the state is labeled as default-off or blocked
- **AND** the user is not led to expect silent activation.

### Requirement: Provenance and rollback references SHALL be visible

The system SHALL render provenance, sourceRefs, and rollback references in the
review UI.

#### Scenario: Import review passes

- **WHEN** the preflight result is PASS
- **THEN** the UI keeps the provenance and rollback references visible near the
  confirmation action
- **AND** the operator can verify what will be recorded before submitting.

### Requirement: No trust-signature marketplace UI SHALL be introduced

The system SHALL not introduce a trust-signature or marketplace UI in the first
POC.

#### Scenario: Operator looks for publisher verification

- **WHEN** the user opens the import UI
- **THEN** the UI does not present a new marketplace or signature workflow
- **AND** the first POC stays bounded to the governance projection only.
