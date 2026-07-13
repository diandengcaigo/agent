# Spec: continuous-compliance

## Requirements

### Requirement: Deterministic compliance runs

AgentHub MUST execute a compliance run for a selected organization or project using a versioned policy pack and return deterministic results for identical inputs.

#### Scenario: Replay returns the same outcome
- **WHEN** the same organization, policy pack, rules, and inputs are replayed
- **THEN** the compliance run produces the same final state and findings.

### Requirement: Org isolation

Compliance runs, findings, and packages MUST be scoped to the selected organization and MUST NOT leak cross-organization data.

#### Scenario: Cross-org data is not returned
- **WHEN** a user requests compliance output for one organization
- **THEN** records from another organization are excluded before results are returned.

### Requirement: Evidence collection

Compliance runs MUST collect policy, audit, execution, and release evidence before finalizing a result.

#### Scenario: Missing required evidence fails the run
- **WHEN** required evidence is absent
- **THEN** the run returns `FAIL` or `WARN` based on the policy pack rule.

### Requirement: Evidence packages

AgentHub MUST generate a downloadable compliance evidence package that includes findings, evidence references, inputs, rule version, and lineage.

#### Scenario: Package export
- **WHEN** a run completes
- **THEN** a package can be exported and linked from the run record.

### Requirement: Feature flags

Compliance capabilities MUST remain behind default-off feature flags until explicitly enabled.

#### Scenario: Default-off surface
- **WHEN** the flags are disabled
- **THEN** the compliance route and API remain unavailable to normal users.

### Requirement: First POC boundary

The First POC MUST use a fixed or versioned policy pack and MUST NOT include custom policy authoring, scheduled scans, or automatic remediation.

#### Scenario: Beta-only capability remains unavailable
- **WHEN** a user attempts to author a new policy in the First POC
- **THEN** the system rejects the request or hides the capability.

