# Industry Packs

## NEW Requirements

### Requirement: Built-in pack catalog

The system SHALL expose industry packs as a built-in, trusted catalog.

#### Scenario: Operator opens the pack surface

- **WHEN** an operator opens `/v8/industry-packs`
- **THEN** the page shows the built-in packs and their high-level metadata
- **AND** it does not expose marketplace or external import behavior.

### Requirement: Pack manifests are declarative

The system SHALL represent each pack with a declarative manifest that lists the
included components and their compatibility requirements.

#### Scenario: Operator inspects a pack

- **WHEN** the operator inspects a pack detail page
- **THEN** the manifest shows the pack version, checksum, components, and
  required capabilities
- **AND** the pack does not contain arbitrary executable code in the first POC.

### Requirement: Installations are validated before apply

The system SHALL validate a pack before installation.

#### Scenario: Installation is requested

- **WHEN** the operator requests an install
- **THEN** the system checks the manifest, checksum, compatibility, permissions,
  and component conflicts
- **AND** the install is rejected if any required check fails.

### Requirement: Pack installation is reversible

The system SHALL support install, activate, deactivate, and uninstall flows for
trusted built-in packs.

#### Scenario: Operator uninstalls a pack

- **WHEN** the operator uninstalls a pack
- **THEN** the system removes only pack-owned objects that are not independently
  modified or referenced
- **AND** retained objects are detached or archived instead of being deleted.

### Requirement: Pack lineage is recorded

The system SHALL store provenance and lineage for every installation.

#### Scenario: Operator reviews installation evidence

- **WHEN** the operator reviews an installation
- **THEN** the evidence includes the manifest hash, component hashes, source
  references, and result hash
- **AND** the installation can be traced back to the built-in pack source.

### Requirement: Access remains org-safe

The system SHALL keep industry pack actions within existing org and RBAC
boundaries.

#### Scenario: Unauthorized access is blocked

- **WHEN** a request lacks the required permissions
- **THEN** the catalog or installation action is rejected by the authorization
  path.

### Requirement: No marketplace in the first POC

The system SHALL not expose an external marketplace or arbitrary pack import in
the first POC.

#### Scenario: External import is disabled

- **WHEN** an operator attempts to import an external pack
- **THEN** the request is rejected or hidden by the default-off feature gate
- **AND** only built-in trusted packs remain available.
