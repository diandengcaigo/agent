# Design: Continuous Compliance

## System shape

The compliance runner sits above the existing policy, audit, and evidence surfaces.
It evaluates a policy pack against a selected org or project snapshot, produces findings, and emits an evidence package that can be replayed later.

## Core objects

- `CompliancePolicyPack`
- `ComplianceControl`
- `ComplianceRun`
- `ComplianceFinding`
- `ComplianceEvidence`
- `CompliancePackage`
- `ComplianceLineage`

## Result states

- `PASS`
- `FAIL`
- `WARN`
- `NOT_APPLICABLE`

## Run states

- `DRAFT`
- `RUNNING`
- `COMPLETED`
- `FAILED`
- `ARCHIVED`

## First POC flow

1. Select an organization or project.
2. Select a policy pack.
3. Load policy, audit, release, and evidence inputs.
4. Evaluate deterministic controls.
5. Emit findings and a final status.
6. Package evidence for download.
7. Persist lineage, rule version, and replay inputs.
8. Replay the same input and verify the same output.

## Reused capabilities

- Policy Engine provides the policy source.
- Audit Log provides the event trail.
- `harden-orchestrator-evidence-gates` provides required evidence evaluation.
- `add-dispatch-harness-loop` provides structured execution evidence and command replay semantics.
- Support Bundle and release evidence artifacts provide the existing export chain.

## UI and API

- UI route: `/v8/compliance`
- Policy pack list API: `GET /api/v8/compliance/policy-packs`
- Run APIs: `POST /api/v8/compliance/runs`, `GET /api/v8/compliance/runs/:id`
- Replay API: `POST /api/v8/compliance/runs/:id/replay`
- Findings API: `GET /api/v8/compliance/runs/:id/findings`
- Package API: `GET /api/v8/compliance/runs/:id/package`

## Risks

- Compliance results must not be inferred from front-end filtering alone.
- Replay must use the same rule version and inputs.
- Evidence packages must stay organization-scoped.
- The First POC must not mutate V7 maintenance or expose policy authoring.

