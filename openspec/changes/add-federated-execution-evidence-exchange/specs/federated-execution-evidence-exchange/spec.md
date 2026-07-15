# Spec: federated-execution-evidence-exchange

## Requirements

### Requirement: Federated execution surface

The system SHALL expose a federated execution surface at `/v9/executions`,
with `/v9/federated-execution` retained as a compatibility alias.

#### Scenario: Organization-scoped execution view

- **WHEN** a user opens `/v9/executions`
- **THEN** the surface loads the active organization context
- **AND** it does not mix unrelated organizations into the same result set.

### Requirement: Execution request projection

The system SHALL present execution request projections that include caller
organization, provider organization, approved capability, approved scope,
input classification, policy decision, credential boundary, evidence
requirements, and revocation status.

#### Scenario: Execution request detail is displayed

- **WHEN** a user opens an execution request detail view
- **THEN** the view shows the request boundary, the approval state, the
  provider boundary, and the evidence requirements.

### Requirement: Existing task runtime remains the executor

The system SHALL coordinate cross-organization execution through the existing
task runtime and dispatch harness rather than creating a new runtime.

#### Scenario: Execution is dispatched through the existing runtime

- **WHEN** an approved request is dispatched
- **THEN** the existing task runtime performs the execution
- **AND** the WP3 surface records the execution boundary rather than replacing
  it.

### Requirement: Approval Center remains authoritative

The system SHALL use the existing Approval Center as the approval authority for
cross-organization execution requests.

#### Scenario: Unapproved request cannot dispatch

- **WHEN** a request has not passed approval
- **THEN** the request cannot dispatch
- **AND** the control plane records the blocked state.

### Requirement: Artifact return remains bounded

The system SHALL return artifacts through the existing Artifact Runtime and
shall keep artifact references linked to the approved execution request.

#### Scenario: Artifact return is displayed

- **WHEN** an execution completes successfully
- **THEN** the view exposes artifact references and lineage
- **AND** it does not create a new artifact runtime.

### Requirement: Recovery and replay remain bounded

The system SHALL use existing recovery and replay services for bounded retry,
rollback, or replay actions.

#### Scenario: Replay preserves policy boundary

- **WHEN** a replay is requested for a failed execution
- **THEN** the replay must use the same policy version and input boundary
- **AND** it must not expand the runtime scope.

### Requirement: Credential boundary is enforced

The system SHALL require short-lived credentials and shall not expose caller
secrets or internal admin identities across the organization boundary.

#### Scenario: Credential leak is blocked

- **WHEN** evidence or artifact output is generated
- **THEN** credentials and secrets are not included in the payload
- **AND** the audit trail records the credential boundary only.

### Requirement: Evidence package is verifiable

The system SHALL produce evidence packages that include execution id,
capability version, policy version, input hash, artifact hash, timestamp,
signature or attestation reference, replay reference, retention, and
ownership.

#### Scenario: Evidence package is reviewed

- **WHEN** a customer auditor opens the evidence package
- **THEN** the package is verifiable
- **AND** it does not expose sensitive caller input or a raw data copy.

### Requirement: Revocation and suspension stop new calls

The system SHALL stop new execution starts immediately when a partner or
capability is revoked or suspended.

#### Scenario: Revoked partner cannot start new work

- **WHEN** the partner is revoked
- **THEN** new execution requests are rejected
- **AND** pending requests are frozen or closed according to policy.

### Requirement: No new runtime or commerce system

The system SHALL NOT introduce a new task runtime, approval runtime, artifact
runtime, federation runtime, metering system, settlement system, or
marketplace in WP3.

#### Scenario: Unscoped commercial action is rejected

- **WHEN** a user attempts to meter or settle execution in WP3
- **THEN** the request is rejected or hidden
- **AND** no commerce runtime is created.
