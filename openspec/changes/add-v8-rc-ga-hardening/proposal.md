# Proposal: RC / GA hardening

## Problem

V8 already has release records, customer-ready packs, signed package archive
docs, and a sealed GA story in the documentation layer, but the RC / GA
hardening work itself is still not represented as a dedicated change.

That leaves several release-critical concerns spread across separate docs and
manual validation steps:

- deterministic gate ordering for Node and Electron ABI handling;
- full regression, upgrade, rollback, and customer-equivalent smoke evidence;
- release record sealing and signed archive production;
- immutable RC / GA tag governance.

## Goal

Create a first-class V8 RC / GA hardening capability that formalizes the
release candidate to GA closeout path as a deterministic, reviewable, and
evidence-backed workflow.

This scope intake is provisional and aligned to the V8 execution sequence. The
first implementation slice should reuse the existing release evidence docs and
closeout surfaces instead of inventing a second release system.

## Target state

- The RC gate is explicit and repeatable.
- ABI preparation follows a deterministic Node / Electron order.
- Upgrade, rollback, security, smoke, and archive evidence are sealed before
  tag creation.
- RC observation and GA readiness are represented as first-class release
  evidence states.
- RC and GA tags remain immutable once published.

## Dependencies

- existing V8 release record and signed package archive docs;
- existing customer-ready pack and closeout plan docs;
- existing ABI guard scripts and release validation commands;
- existing compliance, workspace, federation, and commercialization evidence;
- supporting reuse from WP6, WP7, WP9, WP10, and WP11.

## POC core loop

1. Freeze the V8 RC candidate scope.
2. Run the deterministic release gate with the Node / Electron ABI order.
3. Execute full regression, upgrade, rollback, and customer-equivalent smoke.
4. Seal the release record, signed package archive, and RC observation facts.
5. Verify GA readiness and release sign-off.
6. Create the immutable GA tag from the signed source.

## RC / GA exit

RC / GA hardening reaches exit when the deterministic release gate, release
record, archive, and tag governance are all sealed and reproducible from the
runtime evidence chain.

## Explicitly out of scope

- new V8 product features;
- continued expansion of WP1 through WP11 POCs;
- large architecture rewrites;
- destructive database migrations;
- new industry or commercialization models;
- V7 backport work;
- skipping failed tests to force a release.
