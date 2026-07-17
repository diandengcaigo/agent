# Capability Trust Assurance

## ADDED Requirements

### Requirement: trust assurance must remain projection-first
The system SHALL extend capability trust-assurance signals as a read-first
projection over existing records unless a later change explicitly authorizes a
new gate or mutation path.

#### Scenario: missing assurance data
- **WHEN** a capability source lacks verified publisher, signature, or
  expiration data
- **THEN** the projection SHALL render explicit unknown or not-declared states
- **AND** the projection SHALL remain visible for review

### Requirement: directory trust filtering must stay scoped
The federated directory SHALL be able to surface trust-assurance filters and
risk-grading states using existing org-scoped data only.

#### Scenario: filtering by assurance
- **WHEN** an operator filters for revoked, unverifiable, or high-risk
  capabilities
- **THEN** the directory SHALL use the existing projection data
- **AND** it SHALL NOT invoke a new policy engine

### Requirement: evidence must be replayable
The projection SHALL normalize the evidence bundle enough to support audit and
replay review of trust-assurance decisions.

#### Scenario: review evidence
- **WHEN** an operator opens the evidence view for a capability
- **THEN** the projection SHALL show the normalized evidence refs and version
  chain
- **AND** it SHALL show the current assurance status that was derived from the
  source records

### Requirement: new signing infrastructure is excluded
The system SHALL NOT introduce signing infrastructure, certificate management,
or cross-organization trust-root governance in this change.

#### Scenario: scope boundary
- **WHEN** implementation planning touches signature validation or trust roots
- **THEN** the work SHALL be split into a separate scoped change
- **AND** this change SHALL remain implementation-frozen
