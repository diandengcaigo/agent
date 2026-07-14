# Proposal: Federated Execution and Evidence Exchange

## Problem

V9 needs a governed way to execute approved work across organizations and
exchange evidence back across the boundary.

The repository already has the pieces that such a flow depends on:
task dispatch and execution harnesses, approval records, artifact handling,
recovery and replay semantics, federation trust, organization isolation, and
audit lineage. What it does not yet have is one first-class cross-organization
execution boundary that composes those pieces without creating a duplicate
runtime.

## Goal

Create a federated execution control plane that coordinates approved
cross-organization execution, evidence exchange, artifact return, and bounded
recovery while reusing the existing Task Runtime, Approval Center, Artifact
Runtime, Recovery / Replay services, federation trust, org / RBAC / RLS, and
audit lineage.

The change is a control-plane projection and coordination layer. It must not
introduce a new runtime or a parallel execution engine.

## Reuse policy

WP3 follows this reuse priority:

1. Reuse existing AgentHub V7 / V8 capabilities first.
2. Reuse repository-installed npm dependencies and components second.
3. Introduce mature, actively maintained, license-compatible open source only
   when the repository surface is insufficient.
4. Write only the minimum adapter and glue code required for governed
   cross-organization execution.

This means:

- task dispatch and execution reuse the existing task runtime and harness
  surfaces;
- approval decisions reuse the existing Approval Center;
- artifact creation and review reuse the existing Artifact Runtime;
- retry, rollback, and replay reuse existing recovery and replay services;
- partner identity, trust review, and runtime boundary reuse V8 Federation;
- organization isolation reuses organization / RBAC / RLS;
- audit and evidence reuse the existing audit / evidence lineage;
- feature gating reuses the existing feature-flag infrastructure;
- credential handling reuses existing auth and short-lived token boundaries.

## Target state

- Approved cross-organization execution requests are explicitly bounded and
  auditable.
- Evidence packages and returned artifacts are linked to the approved
  execution record.
- Revocation and suspension stop new calls immediately and preserve history.
- Recovery and replay stay bounded by the approved policy and evidence
  boundary.
- No duplicate runtime, marketplace, or settlement flow is introduced.

## Dependencies

- existing task runtime and dispatch harness;
- existing Approval Center;
- existing Artifact Runtime and artifact review flows;
- existing recovery and replay services;
- existing federation partner identity and trust review evidence;
- existing org identity, RBAC, and RLS;
- existing audit / evidence lineage;
- existing credential and key handling;
- existing feature-flag infrastructure.

## Reuse candidates under evaluation

- `Zod` if the existing schema helpers are insufficient for a shared execution
  request / evidence envelope;
- `OpenFGA` only if existing RBAC / RLS cannot express the federated
  visibility model.

The default assumption is that no new dependency is needed.

## POC core loop

1. Submit an approved cross-organization execution request.
2. Record the approval and execution boundary.
3. Dispatch through the existing task runtime boundary.
4. Return artifact references and evidence packages.
5. Apply bounded retry, rollback, or replay only through existing recovery
   services.
6. Stop new calls when the partner or capability is revoked or suspended.

## Explicit out of scope

- new task runtime;
- new approval runtime;
- new artifact runtime;
- new federation runtime;
- unapproved autonomous cross-organization execution;
- arbitrary third-party code installation;
- marketplace behavior;
- usage metering;
- budget control;
- cost attribution;
- settlement;
- reputation;
- real payment gateway;
- invoice or tax systems;
- unrestricted replay or retry loops.

## Rejected alternatives

- a dedicated cross-organization executor;
- a separate approval plane;
- a separate artifact service;
- a separate replay service;
- a separate credential broker;
- a marketplace-style distribution model.
