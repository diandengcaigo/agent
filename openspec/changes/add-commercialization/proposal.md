# Proposal: Commercialization

## Problem

AgentHub already exposes settlement, cost, and budget data, but those surfaces
are still treated as separate runtime endpoints instead of one commercial
operations capability.

That makes it harder to deliver a clear commercialization boundary:

- settlement evidence is queryable, but not packaged as a first-class lane;
- cost and budget records are visible, but not organized around a single
  commercial operator workflow;
- there is no explicit runtime contract for commercial readiness, evidence, and
  controlled mutation.

## Goal

Create a first-class V8 commercialization capability that makes settlement,
costs, budgets, and commercial evidence queryable from the runtime.

This scope intake is provisional and aligned to the V8 execution sequence. The
first implementation slice should stay inside the current commercial runtime
surfaces and avoid inventing a second billing engine.

## Target state

- The commercialization surface is the canonical place to inspect settlement,
  cost, and budget evidence.
- Existing runtime APIs remain the source of truth for commercial records.
- Commercial operations stay org-scoped and role-aware.
- No new payment processor, invoicing engine, or parallel billing runtime is
  introduced.

## Dependencies

- existing settlement records and runtime billing surfaces;
- existing workspace, portfolio, compliance, and support evidence chains;
- existing org / RBAC boundaries;
- existing V8 commercialization and digital-twin surfaces;
- supporting reuse from WP1, WP2, WP6, WP7, WP8, and WP9.

## POC core loop

1. Open the commercialization surface for an organization or project.
2. Inspect settlement, cost, and budget state from the runtime.
3. Create or update a settlement record with human confirmation.
4. Create or update a budget guardrail for the selected project.
5. Verify that the commercial evidence remains org-scoped and queryable.
6. Capture the evidence chain for release or customer review.

## Beta.2 exit

Commercialization reaches Beta.2 when the runtime commercial records are
queryable, writable, and evidence-backed across the supported V8 delivery
surfaces.

## Explicitly out of scope

- new payment gateway integration;
- invoicing or tax calculation engines;
- marketplace or solution-pack distribution;
- a second billing runtime;
- automatic financial mutation;
- V7 backport work.
