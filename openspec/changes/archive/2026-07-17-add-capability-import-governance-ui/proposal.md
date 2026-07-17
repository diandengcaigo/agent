# Proposal: Capability Import Governance UI

## Problem

The backend governance slice now exists:

- skill bundle import has a shared compatibility matrix and mutation gate;
- industry pack validation exposes the same governance projection;
- external capability sources are blocked by default;
- provenance, source references, and rollback references are present in the
  response contract.

But the product surfaces still do not explain those results clearly to an
operator before mutation.

That means the system can validate capability import correctly in API calls
while still leaving the user blind to:

- whether the import/install is compatible;
- why a mutation is blocked;
- whether external sources are disabled;
- what provenance and rollback information will be retained.

## Goal

Turn the existing governance contract into a product-visible UI flow for
capability import and install, without introducing any new trust-metadata
system.

The first UI POC should focus on:

- skill import preflight;
- industry pack compatibility display;
- permission-blocked state and actionable reasons;
- default-off external source messaging;
- provenance, source references, and rollback references in the review UI.

## Target state

- Operators can see preflight compatibility before a mutation is submitted.
- Viewer or otherwise unauthorized roles see a clear blocked state.
- External sources are visibly default-off in the UI.
- The UI reuses the existing skill and pack review surfaces.
- No new trust-signature, publisher identity, or marketplace layer is added.

## Dependencies

- existing `add-capability-import-governance` backend contract;
- existing `/management` skill import/export workflow;
- existing `/v8/skills` and `/v8/industry-packs` surfaces;
- existing v8 feature flags and shell layout;
- existing Playwright and component test infrastructure;
- existing design language and v8 visual shell.

## POC core loop

1. Open the skill import or industry pack review surface.
2. Inspect compatibility, permission, and provenance information before
   mutation.
3. See external source blocking or default-off state clearly.
4. Submit only when the preflight result is PASS.
5. Keep the blocked reason and rollback reference visible after the result.

## Non-goals

- high-assurance trust signatures;
- publisher identity verification;
- certification marketplaces;
- cross-organization capability sharing;
- new runtime or registry layer;
- generalized supply-chain signing infrastructure.
