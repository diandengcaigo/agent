# Skill Evolution

## NEW Requirements

### Requirement: Registry-first skill surface

The system SHALL expose skill evolution as a registry-first V8 capability.

#### Scenario: Operator opens the skill surface

- **WHEN** an operator opens `/v8/skills`
- **THEN** the page shows the live skill registry summary and registry cards
- **AND** it does not introduce a separate skill execution runtime.

### Requirement: Skill CRUD remains the source of truth

The system SHALL use the existing skill registry as the source of truth for
create, update, and delete actions.

#### Scenario: Operator edits a skill

- **WHEN** the operator edits a skill from the management path
- **THEN** the update is persisted in the existing registry
- **AND** the V8 surface reflects the updated registry state.

### Requirement: Import and export are deterministic

The system SHALL support deterministic import and export of skill bundles.

#### Scenario: Operator exports a skill bundle

- **WHEN** the operator exports a skill bundle
- **THEN** the exported JSON contains the selected skills and metadata
- **AND** the import path can restore the bundle without ambiguity.

### Requirement: Usage tracking is visible

The system SHALL expose persisted usage counts and success-rate metadata for the
registry.

#### Scenario: Registry usage is displayed

- **WHEN** an operator views the skill surface
- **THEN** the page shows use count and success-rate information for skills
- **AND** the values come from persisted registry state.

### Requirement: Access remains org-safe

The system SHALL keep skill registry actions within existing auth and RBAC
boundaries.

#### Scenario: Unauthorized access is blocked

- **WHEN** a request lacks the required permissions
- **THEN** the registry actions are rejected by the existing authorization path.

### Requirement: No parallel runtime

The system SHALL not introduce a separate skill execution runtime in the first
POC.

#### Scenario: Registry changes reuse existing services

- **WHEN** a skill is created or imported
- **THEN** the existing registry and prompt-rendering services handle the change
- **AND** no new executor is added for the POC.
