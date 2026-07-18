# Spec: stream-events

## ADDED Requirements

### Requirement: API and event boundaries SHALL be explicit

Every planned task board and AgentOps surface SHALL define list, detail, action, stream, and error boundaries before implementation.

#### Scenario: Endpoint contract exists
- **WHEN** an endpoint is planned
- **THEN** it declares method, path, request schema, response schema, error envelope, permission requirement, event payload, reducer effect, and idempotency behavior.

### Requirement: Project facts SHALL not depend only on SSE

SSE SHALL remain the live update transport and SHALL NOT become the only source of truth for project facts.

#### Scenario: Client disconnects
- **WHEN** a client disconnects from SSE
- **THEN** durable project state can still be reconstructed from project events, persisted rows, checkpoints, artifacts, and provenance.

### Requirement: Error envelopes SHALL be typed

API failures for the roadmap slice SHALL use a typed error envelope that lets the UI distinguish validation errors, version conflicts, policy denials, missing records, retryable failures, and unavailable dependencies.

#### Scenario: Version conflict
- **WHEN** a task update uses a stale version
- **THEN** the API returns a typed version conflict response that the UI can present as refresh/retry guidance.

### Requirement: Event reducers SHALL be idempotent

Reducers handling project events and stream updates SHALL tolerate repeated events, stale versions, and out-of-order delivery where possible.

#### Scenario: Duplicate event arrives
- **WHEN** the same event is delivered twice
- **THEN** the materialized task projection is not corrupted.
