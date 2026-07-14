# Spec: federation-partner-onboarding

## Requirements

### Requirement: Canonical federation route

AgentHub MUST expose a federation and partner onboarding surface at
`/v8/federation` and MAY accept organization scope parameters for the selected
runtime context.

#### Scenario: Organization-scoped federation view
- **WHEN** a user opens `/v8/federation?orgId=<id>`
- **THEN** the surface loads that organization context and does not mix in
  unrelated organizations.

### Requirement: Partner trust review

The federation surface MUST present partner candidate evidence, trust checks,
and runtime boundary checks before onboarding can be confirmed.

#### Scenario: Missing trust evidence blocks onboarding
- **WHEN** trust evidence is missing or invalid
- **THEN** the onboarding flow cannot be confirmed.

### Requirement: Controlled onboarding

AgentHub MUST require human confirmation before a partner is activated in the
selected organization scope.

#### Scenario: Human confirmation is required
- **WHEN** a partner is onboarded
- **THEN** the flow records explicit confirmation before activation.

### Requirement: Evidence and lineage

The onboarding flow MUST record the evidence sources, runtime boundary checks,
and lineage needed to explain why a partner was activated.

#### Scenario: Evidence is queryable
- **WHEN** a partner onboarding record is opened
- **THEN** the user can inspect the trust evidence and lineage used for the
  decision.

### Requirement: Revocation and suspension

AgentHub MUST support revoking or suspending an onboarded partner and MUST keep
the boundary sealed after the change.

#### Scenario: Partner is revoked
- **WHEN** a partner is revoked or suspended
- **THEN** the runtime stops treating the partner as active for the selected
  organization.

### Requirement: Organization isolation

Partner candidates, onboarding actions, and evidence MUST remain scoped to the
selected organization and MUST NOT leak cross-organization data.

#### Scenario: Cross-org data is not returned
- **WHEN** a user requests federation output for one organization
- **THEN** records from another organization are excluded before results are
  returned.

### Requirement: Feature flags

Federation capabilities MUST remain behind default-off feature flags until
explicitly enabled.

#### Scenario: Default-off surface
- **WHEN** the flags are disabled
- **THEN** the federation route remains unavailable to normal users.

### Requirement: First POC boundary

The First POC MUST validate a single partner onboarding and revocation flow and
MUST NOT include a marketplace, automatic federation, or cross-organization
sharing.

#### Scenario: Beta-only capability remains unavailable
- **WHEN** a user attempts a marketplace or automatic federation flow in the
  First POC
- **THEN** the system rejects the request or hides the capability.
