# Design: Federated Partner and Capability Directory

## Overview

The federated directory is a projection layer, not a new runtime. It composes
existing V8 partner identity, skill registry, industry pack registry, auth,
RBAC, RLS, and audit lineage into a single org-scoped discovery surface.

It follows a reuse-first policy:

1. Reuse existing AgentHub V7 / V8 capabilities first.
2. Reuse installed npm dependencies and bundled components second.
3. Evaluate mature, license-compatible open-source projects only when the
   repository surface is insufficient.
4. Add only the minimum adapter and glue code needed for the directory view.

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

### Existing capability inventory

- Partner identity and trust status from V8 Federation / Partner Onboarding.
- Skill metadata and version data from V8 Skill Evolution Registry.
- Industry pack metadata and lineage from V8 Industry Pack Registry.
- Organization, RBAC, and RLS controls from the existing auth system.
- Audit lineage and evidence references from the current audit / evidence
  model.
- Feature flag gating from the existing flag infrastructure.

### Candidate dependency assessment

- `TanStack Table`: preferred fallback if the existing table components cannot
  cover sorting, filtering, and grouping cleanly.
- `Zod`: preferred fallback if existing schema helpers cannot unify runtime
  validation and static inference.
- SQLite FTS5: preferred fallback if the current SQLite query layer needs a
  local search index.
- `OpenFGA`: evaluate only if RBAC / RLS cannot express the visibility model.

### Boundaries

- No new runtime.
- No remote execution.
- No install or invoke action.
- No marketplace.
- No capability publish approval workflow.
- No cross-org data leakage.
- No duplicated authority data source.
- No broad Data Grid reimplementation.
- No bespoke schema validation layer per endpoint.

### Minimal custom code boundary

Allowed custom code in WP1 is limited to:

- V8 source to V9 directory projection mapping;
- cross-organization visibility query composition;
- directory aggregation API;
- capability display model;
- limited UI composition;
- business-rule tests.

Anything outside that boundary requires a reuse or dependency assessment first.

## Failure handling

- Missing trust evidence results in a blocked or partial projection.
- Unauthorized access is rejected by existing auth and RBAC paths.
- Cross-organization data requests return only authorized records.
- Invalid metadata drafts are rejected without mutating the underlying source
  records.
