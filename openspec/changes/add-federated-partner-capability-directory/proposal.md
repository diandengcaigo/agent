# Proposal: Federated Partner and Capability Directory

## Problem

V9 needs a first-class way to project trusted partner and capability metadata
across organization boundaries without creating a new runtime or enabling
remote execution.

Right now, the repository evidence supports partner trust, skill registry,
industry pack registry, and organization identity, but those facts are not yet
assembled into one governed directory view for discovery and review.

## Goal

Create a controlled federated directory capability that lets an operator or
authorized reviewer discover partners and capabilities, inspect trust and
boundary context, and audit the lineage used to build that projection.

This scope is read-first and org-scoped. It may support controlled draft edits
to directory metadata, but it must not perform install, invoke, publish, or
remote execution actions.

## Reuse policy

WP1 follows this reuse priority:

1. Reuse existing AgentHub V7 / V8 capabilities first.
2. Reuse repository-installed npm dependencies and components second.
3. Introduce mature, actively maintained, license-compatible open source only
   when the existing repository surface is insufficient.
4. Write only the minimal business adapter and glue code needed for the
   directory projection.

This means:

- partner identity and trust state reuse V8 Federation / Partner Onboarding;
- skill directory reuse V8 Skill Evolution Registry;
- industry pack directory reuse V8 Industry Pack Registry;
- organization isolation reuses organization / RBAC / RLS;
- audit and lineage reuse the existing audit / evidence model;
- feature flags reuse the existing flag infrastructure;
- table, validation, search, and authorization gaps are filled only after a
  reuse assessment.

## Target state

- Partners and capabilities are discoverable from one directory surface.
- Directory entries remain scoped to the visible organization context.
- Trust status, runtime boundary, lifecycle state, and audit lineage are
  projected from existing V8 sources.
- Capability types stay limited to `SKILL` and `INDUSTRY_PACK` in the first
  POC.
- No new runtime, marketplace, or execution path is introduced.

## Dependencies

- existing federation partner identity and trust review evidence;
- existing skill and industry pack registry records;
- existing organization identity, RBAC, and RLS boundaries;
- existing audit lineage and feature flag surfaces;
- existing API auth and error conventions;
- supporting reuse from WP1 foundation evidence and V8-shipped surfaces.

## Reuse candidates under evaluation

- `TanStack Table` if the current table components cannot satisfy sorting,
  filtering, and grouping needs.
- `Zod` if existing schema helpers cannot provide shared runtime validation and
  type inference.
- SQLite FTS5 if the existing SQLite baseline cannot provide directory search.
- `OpenFGA` only if RBAC / RLS cannot express the required visibility
  relationships.

## POC core loop

1. Open the federated directory surface for an organization.
2. Inspect the partner list and capability list.
3. Filter or search by trust, lifecycle, visibility, or version.
4. Open a partner detail view or capability detail view.
5. Review lineage, boundary, and residency metadata.
6. Confirm the directory does not expose remote execution or installation.

## Explicit out of scope

- remote task execution;
- cross-organization task routing;
- artifact exchange or evidence exchange;
- usage metering or budget control;
- settlement or reputation calculation;
- capability publish approval workflows;
- install or invoke execution flows;
- new task, approval, or artifact runtimes;
- public marketplace or arbitrary third-party plugin market.

## Rejected alternatives

- a second Partner source of truth;
- a second Skill registry;
- a second Industry Pack registry;
- a new Data Grid implementation;
- a standalone search cluster;
- a bespoke schema validator for every endpoint;
- a new authorization plane before existing RBAC / RLS is proven insufficient.
