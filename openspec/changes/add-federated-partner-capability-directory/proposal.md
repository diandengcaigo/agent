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

