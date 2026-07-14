# Design: Federated Partner and Capability Directory

## Overview

The federated directory is a projection layer, not a new runtime. It composes
existing V8 partner identity, skill registry, industry pack registry, auth,
RBAC, RLS, and audit lineage into a single org-scoped discovery surface.

## Architecture

```text
V8 partner identity / trust evidence
  + V8 skill registry
  + V8 industry pack registry
  + org identity / RBAC / RLS
  + audit lineage / feature flag state
  -> federated directory projection
  -> partner list / capability list / detail views / filters
```

### Primary behavior

- The directory presents trusted projections only.
- Visible data is filtered by organization scope and permission state.
- Partner and capability details include source lineage, trust state, lifecycle
  status, runtime boundary summary, and data residency declaration.
- Controlled draft edits may update directory metadata, but they do not change
  published lifecycle state.

### Data model

#### Partner Directory Entry

- `partnerId`
- `organizationId`
- `displayName`
- `status`
- `trustStatus`
- `runtimeBoundaryStatus`
- `credentialLifecycleStatus`
- `supportedRegions`
- `dataResidencyDeclaration`
- `capabilityCount`
- `lastReviewedAt`
- `createdAt`
- `updatedAt`

#### Capability Directory Entry

- `capabilityId`
- `partnerId`
- `capabilityType`
- `name`
- `description`
- `version`
- `lifecycleStatus`
- `visibility`
- `trustRequirement`
- `installEligibility`
- `invokeEligibility`
- `dataClassification`
- `runtimeBoundary`
- `evidenceRequirement`
- `publishedAt`
- `updatedAt`

### Reuse boundaries

The first POC should reuse, not rebuild:

- federation partner identity evidence;
- skill registry data;
- industry pack registry data;
- organization and RBAC rules;
- RLS and audit lineage;
- feature flag gating;
- existing API conventions.

### Boundaries

- No new runtime.
- No remote execution.
- No install or invoke action.
- No marketplace.
- No capability publish approval workflow.
- No cross-org data leakage.

## Failure handling

- Missing trust evidence results in a blocked or partial projection.
- Unauthorized access is rejected by existing auth and RBAC paths.
- Cross-organization data requests return only authorized records.
- Invalid metadata drafts are rejected without mutating the underlying source
  records.

