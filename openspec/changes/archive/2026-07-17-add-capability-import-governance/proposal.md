# Proposal: Capability Import Governance

## Problem

AgentHub already has two adjacent capability surfaces:

- registry-first skill evolution with bundle import/export;
- built-in industry packs with validated install/activate flows.

Those surfaces are still governed separately, so the system does not yet have a
single review contract for:

- compatibility between a candidate bundle and the target workspace/org;
- permission gating before import or install;
- provenance and rollback expectations for imported capability material.

That gap makes it easy for the import path to drift from the pack path, or for
future supply-chain projections to describe a capability that the live import
flow cannot actually enforce.

## Goal

Create a first-class V8 governance slice for capability import that reuses the
existing skill registry and industry pack registry, while adding a shared
compatibility matrix and permission summary.

The first POC should focus on:

- shared compatibility checks for skill bundles and built-in packs;
- explicit permission review before import/install;
- provenance, version, and source tracking for imported capability material;
- reversible failure behavior using the existing registry and pack flows.

## Target state

- The existing skill registry and industry pack registry remain the source of
  truth.
- The system exposes one compatibility and permission story for capability
  import.
- Incompatible imports fail fast with actionable reasons.
- No new runtime, marketplace, or arbitrary code distribution layer is
  introduced.

## Dependencies

- existing skill CRUD and import/export routes;
- existing industry pack catalog and installation service;
- existing org / RBAC / auth boundaries;
- existing audit and evidence tracking;
- existing feature-flag infrastructure;
- existing V9 supply-chain projection for downstream visibility.

## POC core loop

1. Inspect a candidate skill bundle or built-in pack.
2. Compute the compatibility matrix for the target org and role.
3. Show permission, source, and version summary before mutation.
4. Import or install only when the compatibility checks pass.
5. Record provenance and rollback state in the existing registries.

## Non-goals

- a new capability master runtime;
- a marketplace or public distribution layer;
- cross-organization sharing;
- automatic upgrades;
- remote execution;
- arbitrary code installation.
