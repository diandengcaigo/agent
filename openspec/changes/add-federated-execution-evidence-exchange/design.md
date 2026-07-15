# Design: Federated Execution and Evidence Exchange

## Overview

WP3 is a coordination layer over the existing execution, approval, artifact,
recovery, and federation surfaces.

It does not create a new runtime. Instead it ties together the approved
cross-organization request, the provider-side execution boundary, the returned
artifact references, and the evidence package needed to verify the run.

## Architecture

```text
Caller org
  -> federation trust / org identity / RBAC / RLS
  -> federated execution control plane
  -> Approval Center
  -> existing task runtime / dispatch harness
  -> provider execution boundary
  -> Artifact Runtime
  -> evidence lineage / audit store
  -> recovery / replay services
```

### Primary behavior

- Execution requests are approved against a bounded scope, policy decision,
  and credential boundary.
- The control plane coordinates the existing runtime boundary rather than
  replacing it.
- Returned artifacts are referenced through the existing artifact system.
- Evidence is produced as a verifiable package, not as a raw data dump.
- Revocation and suspension stop new calls, but historical evidence remains
  traceable under policy.

### Core objects

- `FederatedExecutionRequest`
- `ExecutionAuthorization`
- `ExecutionBoundary`
- `EvidenceEnvelope`
- `ArtifactReturnRecord`
- `RecoveryDirective`
- `RevocationNotice`

### Reuse boundaries

The first POC should reuse, not rebuild:

- Task Runtime and dispatch harness for execution;
- Approval Center for approval records and decision gates;
- Artifact Runtime for artifact return and review;
- Recovery / Replay services for bounded retry and rollback;
- federation identity / trust / runtime boundary for partner context;
- org / RBAC / RLS for visibility and isolation;
- audit / evidence lineage for verification and disputes;
- feature flags for default-off release gating;
- existing auth and credential handling for short-lived access.

### UI and API

- UI route: `/v9/executions`
- Compatibility alias: `/v9/federated-execution`
- Optional scoped route: `/v9/executions?requestId=<id>`
- API routes:
  - `GET /api/v9/executions`
  - `GET /api/v9/executions/:id`
  - `GET /api/v9/executions/:id/evidence`
  - `GET /api/v9/executions/:id/recovery`
  - Compatibility alias:
    - `GET /api/v9/federated-execution`
    - `GET /api/v9/federated-execution/:id`
    - `GET /api/v9/federated-execution/:id/evidence`
    - `GET /api/v9/federated-execution/:id/recovery`

### Failure handling

- Unauthorized access is rejected by the existing authorization path.
- Revoked or suspended partners cannot start new calls.
- Missing evidence keeps the request in a blocked or partial state.
- Recovery or replay failures remain bounded and do not widen the runtime
  boundary.
- Sensitive input must not leak into artifacts, logs, or evidence payloads.

## Data model

### Federated Execution Request

- `requestId`
- `callerOrganizationId`
- `providerOrganizationId`
- `approvedCapabilityId`
- `approvedScope`
- `inputClassification`
- `policyDecision`
- `executionTimeWindow`
- `credentialBoundary`
- `evidenceRequirements`
- `revocationStatus`
- `requestedAt`
- `approvedAt`
- `completedAt`

### Evidence Envelope

- `executionId`
- `capabilityVersion`
- `policyVersion`
- `inputHash`
- `artifactHash`
- `timestamp`
- `signatureStatus`
- `attestationReference`
- `replayReference`
- `retention`
- `ownership`

### Artifact Return Record

- `artifactId`
- `executionId`
- `providerOrganizationId`
- `consumerOrganizationId`
- `artifactType`
- `returnStatus`
- `lineageReference`
- `acceptedAt`

## Risks

- The execution boundary must not become a new task runtime.
- Recovery and replay must remain bounded by the approved policy.
- Evidence must be verifiable without exposing sensitive inputs.
- The change must not leak into metering or settlement behavior.
