# Design: Federated Usage Metering, Budget Control, and Cost Attribution

## Overview

WP4 is a control plane over the existing usage, budget, cost, audit, evidence,
and execution surfaces.

It does not create a new runtime. Instead it composes approved execution
records, usage events, budget decisions, cost attribution, and dispute-ready
lineage into a governed projection layer.

## Architecture

```text
Caller org
  -> org identity / RBAC / RLS
  -> WP3 execution record / artifact / evidence references
  -> usage event projection
  -> budget check projection
  -> cost attribution projection
  -> audit / evidence lineage
  -> dispute-ready lineage view
```

### Primary behavior

- Usage events are bound to approved execution records.
- Budget decisions are projected before downstream cost attribution.
- Cost attribution records caller and provider organizations, partner ids,
  capability ids, capability versions, and evidence references.
- Dispute-ready lineage links usage, cost, execution, artifact, and evidence
  records.
- The control plane does not draft settlement or update reputation.

### Core objects

- `UsageEvent`
- `BudgetDecision`
- `CostAttributionRecord`
- `DisputeLineageRecord`
- `UsageProjection`
- `CostProjection`

### Reuse boundaries

The first POC should reuse, not rebuild:

- V8 Commercialization and budgets for budget context;
- V8 Cost ledger for cost attribution anchors;
- WP3 execution, artifact, and evidence references for execution lineage;
- org / RBAC / RLS for visibility and isolation;
- audit / evidence lineage for dispute-ready evidence;
- feature flags for default-off release gating;
- existing auth and credential handling for short-lived access.

### UI and API

- UI route: `/v9/cost`
- Compatibility alias: `/v9/usage`
- API routes:
  - `GET /api/v9/cost`
  - `GET /api/v9/cost/usage`
  - `GET /api/v9/cost/usage/:id`
  - `GET /api/v9/cost/budgets`
  - `GET /api/v9/cost/attribution/:id`
  - `GET /api/v9/cost/lineage/:id`
  - Compatibility alias:
    - `GET /api/v9/usage`
    - `GET /api/v9/usage/:id`

### Failure handling

- Unauthorized access is rejected by the existing authorization path.
- Budget violations remain visible and attributable.
- Missing execution or evidence references keep the usage record in a partial
  or blocked state.
- Dispute lineage failures do not widen the runtime boundary.
- Sensitive input must not leak into cost records, logs, or evidence payloads.

## Data model

### Usage Event

- `usageEventId`
- `executionId`
- `callerOrganizationId`
- `providerOrganizationId`
- `partnerId`
- `capabilityId`
- `capabilityVersion`
- `usageType`
- `quantity`
- `unit`
- `recordedAt`
- `budgetReference`
- `budgetDecision`
- `costAmount`
- `currency`
- `attributionRule`
- `evidenceReference`
- `disputeStatus`
- `lineage`

### Budget Decision

- `budgetReference`
- `organizationId`
- `executionId`
- `decision`
- `limitAmount`
- `remainingAmount`
- `currency`
- `recordedAt`
- `evidenceReference`

### Cost Attribution Record

- `costAttributionId`
- `usageEventId`
- `executionId`
- `organizationId`
- `partnerId`
- `capabilityId`
- `capabilityVersion`
- `costAmount`
- `currency`
- `attributionRule`
- `evidenceReference`
- `recordedAt`

### Dispute-ready Lineage

- `lineageId`
- `usageEventId`
- `executionId`
- `artifactRef`
- `evidenceRef`
- `budgetReference`
- `budgetDecision`
- `attributionRule`
- `recordedAt`
- `retention`
- `disputeStatus`

## Risks

- The cost boundary must not become a settlement runtime.
- Budget checks must remain read-first and auditable.
- Attribution must be verifiable without exposing raw secrets.
- The change must not leak into reputation or payment behavior.

