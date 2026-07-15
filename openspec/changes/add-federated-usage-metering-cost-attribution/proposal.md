# Proposal: Federated Usage Metering, Budget Control, and Cost Attribution

## Problem

V9 needs a governed way to record execution usage, attribute cost to the
correct organization and partner, enforce budget boundaries, and provide
dispute-ready lineage for finance and audit review.

The repository already has the commercial, cost, audit, evidence, execution,
and organization primitives needed for that flow. What it does not yet have is
a first-class V9 control plane that composes those records without creating a
new metering, cost, or settlement runtime.

## Goal

Create a usage and cost control plane for V9 that projects execution usage,
budget checks, cost attribution, and dispute-ready lineage from the existing
V8 Commercialization, V8 Cost, audit / evidence, organization / RBAC / RLS,
and WP3 execution records.

The change is a control-plane projection and coordination layer. It must not
introduce a new metering runtime, a new cost runtime, a settlement system, or
real payment flow.

## Reuse policy

WP4 follows this reuse priority:

1. Reuse existing AgentHub V7 / V8 capabilities first.
2. Reuse repository-installed npm dependencies and components second.
3. Introduce mature, actively maintained, license-compatible open source only
   when the repository surface is insufficient.
4. Write only the minimum adapter and glue code required for governed usage
   metering and cost attribution.

This means:

- usage and budget records reuse the existing V8 Commercialization and budget
  surfaces;
- cost attribution reuses the existing V8 Cost ledger and the audit lineage;
- dispute-ready lineage reuses the existing audit / evidence chain and WP3
  execution evidence;
- organization isolation reuses organization / RBAC / RLS;
- feature gating reuses the existing feature-flag infrastructure;
- credential and identity handling reuse existing short-lived, auditable
  boundaries.

## Target state

- Usage events are linked to approved execution records.
- Budget checks are visible and auditable before downstream cost attribution.
- Cost attribution is tied to caller and provider organizations, partner ids,
  capability ids, and evidence references.
- Dispute-ready lineage can be reviewed without exposing raw secrets or
  settlement behavior.
- No duplicate metering, cost, or settlement runtime is introduced.

## Dependencies

- existing V8 Commercialization and budget surfaces;
- existing V8 Cost ledger and cost-related records;
- existing WP3 execution records and evidence references;
- existing audit / evidence lineage;
- existing org identity, RBAC, and RLS;
- existing credential and feature-flag handling.

## Reuse candidates under evaluation

- `Zod` if the existing schema helpers are insufficient for a shared usage
  event or cost envelope;
- `TanStack Table` if the existing UI table patterns are insufficient for the
  cost and budget views;
- `OpenFGA` only if existing RBAC / RLS cannot express the visibility model.

The default assumption is that no new dependency is needed.

## POC core loop

1. Read the approved WP3 execution record.
2. Record a usage event tied to the execution boundary.
3. Apply the relevant budget check.
4. Attribute cost to the owning organization and partner boundary.
5. Expose dispute-ready lineage and evidence references.
6. Stop short of settlement, reputation, or payment behavior.

## Explicit out of scope

- settlement;
- reputation;
- real payment gateway;
- invoice or tax systems;
- automatic funds transfer;
- new metering runtime;
- new cost runtime;
- new settlement runtime;
- unbounded autonomous financial actions;
- any WP5 functionality.

## Rejected alternatives

- a dedicated metering engine;
- a separate budget service;
- a separate attribution ledger;
- a separate dispute platform;
- a settlement-style commercial closeout flow;
- a payment gateway integration;
- a marketplace-style business model.

