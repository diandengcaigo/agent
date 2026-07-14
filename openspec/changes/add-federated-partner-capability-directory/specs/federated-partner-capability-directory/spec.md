# Spec: federated-partner-capability-directory

## Requirements

### Requirement: Federated directory surface

The system SHALL expose a federated partner and capability directory surface at
`/v9/directory`.

#### Scenario: Organization-scoped directory view

- **WHEN** a user opens `/v9/directory`
- **THEN** the surface loads the active organization context
- **AND** it does not mix unrelated organizations into the same result set.

### Requirement: Partner projections

The system SHALL present partner directory projections that include identity,
ownership, trust, boundary, credential lifecycle, region, and audit context.

#### Scenario: Partner detail is displayed

- **WHEN** a user opens a partner detail view
- **THEN** the view shows partner identity, trust status, runtime boundary
  summary, credential lifecycle status, and lineage references.

### Requirement: Capability projections

The system SHALL present capability directory projections for trusted skills and
industry packs only.

#### Scenario: Capability detail is displayed

- **WHEN** a user opens a capability detail view
- **THEN** the view shows capability type, version, lifecycle status,
  visibility, trust requirement, install eligibility, invoke eligibility, data
  classification, and boundary summary.

### Requirement: Capability type is constrained

The system SHALL limit the first WP1 OpenSpec to `SKILL` and `INDUSTRY_PACK`
capability types.

#### Scenario: Unsupported capability type is rejected

- **WHEN** a request attempts to classify a capability as another type
- **THEN** the request is rejected or hidden by the directory projection layer.

### Requirement: Existing authority sources remain the source of truth

The system SHALL project partner and capability directory records from the
existing AgentHub authority sources rather than duplicating them into a second
source of truth.

#### Scenario: Directory projection reuses current records

- **WHEN** a directory view is rendered
- **THEN** the partner, capability, trust, lifecycle, and lineage data come
  from the existing AgentHub sources of record
- **AND** the view does not create a parallel authoritative registry.

### Requirement: Search and filter remain org-safe

The system SHALL support search and filter behavior for the directory while
preserving organization isolation and visibility boundaries.

#### Scenario: Filtered results remain scoped

- **WHEN** a user filters by trust, lifecycle, visibility, or version
- **THEN** only records visible to the active organization are returned.

### Requirement: Controlled metadata drafts

The system SHALL allow only controlled draft updates to directory metadata
fields, not lifecycle changes.

#### Scenario: Partner admin edits a profile draft

- **WHEN** a partner admin updates directory profile metadata
- **THEN** the change is recorded as a draft or metadata update
- **AND** the published lifecycle status is not changed by WP1.

### Requirement: Audit lineage is visible

The system SHALL surface audit lineage and source references for each partner
and capability projection.

#### Scenario: Auditor reviews lineage

- **WHEN** a customer auditor opens a directory record
- **THEN** the view exposes the source references used to build the projection.

### Requirement: Feature flag default off

The system SHALL keep the WP1 directory surface behind a default-off feature
flag until the change is explicitly enabled.

#### Scenario: Disabled flag hides the surface

- **WHEN** the feature flag is disabled
- **THEN** normal users cannot access the directory route.

### Requirement: No new runtime

The system SHALL not introduce a new runtime, remote execution path, or
installation path in WP1.

#### Scenario: Install and invoke remain unavailable

- **WHEN** a user attempts to install or invoke a capability from the directory
  surface
- **THEN** the action is rejected or hidden
- **AND** no execution runtime is created.
