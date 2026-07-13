# Change: Add Continuous Compliance

## Problem

The current system has useful but fragmented policy, audit, evidence gate, and release evidence surfaces.
It lacks a deterministic, repeatable, auditable compliance loop that can evaluate an org or project against a policy pack and export a usable evidence package.

## Goal

Combine policy evaluation, audit events, evidence collection, compliance findings, and evidence package export into a deterministic and replayable capability.

## Dependencies

- `harden-orchestrator-evidence-gates`
- `add-dispatch-harness-loop`
- existing Policy Engine
- existing Audit Log
- existing Support Bundle / release evidence chain

## First POC scope

- Choose one organization or project.
- Select one policy pack.
- Execute a deterministic compliance run.
- Collect audit, policy, and execution evidence.
- Emit `PASS` / `FAIL` / `WARN`.
- Generate a downloadable evidence package.
- Persist inputs, rule version, results, and lineage.
- Support replay with the same input producing the same outcome.

## First POC scenario

Release Readiness Compliance Check.

Suggested checks:

- P0 / P1 equals 0.
- Required tests pass.
- Production audit passes.
- GA sign-off exists.
- Workspace is clean.
- Upgrade / rollback evidence exists.
- Required evidence is complete.
- Accepted exclusions are explicitly recorded.

## Explicitly out of scope for First POC

- Custom policy authoring.
- Multi-framework policy mapping.
- Scheduled continuous scans.
- Automatic remediation.
- Cross-organization compliance.
- External audit platform integrations.
- Trend analysis or risk prediction.

## Beta follow-up

Beta work may add the above capabilities, but it must remain separate and unimplemented in the First POC tasks.

