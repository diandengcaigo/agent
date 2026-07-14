# AgentHub V9 WP1 Scope Intake Record

## Scope intake status

| Field | Value |
|---|---|
| WP | WP1 — Federated Partner and Capability Directory |
| Scope Intake | COMPLETE |
| OpenSpec Change | `add-federated-partner-capability-directory` |
| OpenSpec Status | CREATED |
| Target Stage | FIRST POC |
| Implementation | NOT STARTED |
| develop/v9 | CREATED AND PUSHED |
| Branch Head | `9ae0d00eae054695d9758eeb42c37b248d69a751` |

## Scope statement

WP1 establishes a cross-organization Partner and Capability directory projection
that is discoverable, auditable, and permission-controlled.

It reuses V8 federation identity, skill registry, industry pack registry,
organization identity, RBAC, RLS, audit lineage, and feature flags.

It does not trigger remote execution, installation, invocation, settlement, or
new runtime creation.

## In scope

- Partner directory projection.
- Capability directory projection.
- Partner identity reference.
- Organization ownership projection.
- Trust status projection.
- Runtime boundary summary.
- Credential lifecycle status projection.
- Capability metadata projection.
- Skill and Industry Pack references.
- Capability version projection.
- Visibility boundary and organization isolation.
- Search, filter, and discovery.
- Lifecycle status projection.
- Audit lineage.
- Feature flag default-off behavior.
- Read-only UI, API, and permission enforcement for the directory surface.

## Out of scope

- Remote task execution.
- Cross-organization task routing.
- Artifact exchange.
- Evidence exchange.
- Usage metering.
- Budget control.
- Cost attribution.
- Settlement draft generation.
- Partner reputation calculation.
- Capability publish approval flow.
- Skill or pack installation implementation.
- New Task Runtime.
- New Approval Runtime.
- New Artifact Runtime.

## OpenSpec classification

The WP1 intake OpenSpec is classified as:

- scope-only;
- org-scoped;
- read-first;
- no-new-runtime;
- no-remote-execution.

## Closure evidence

This record is closed when the following exist:

- the OpenSpec change folder and its proposal, design, tasks, and spec;
- the updated V9 classification ledger entry;
- the updated activation record showing WP1 scope intake complete;
- no feature branch for WP1 implementation yet.

