# Proposal: V9 RC / GA hardening

## Problem

V9 has a frozen release-control boundary, but RC / GA hardening is not yet
represented as a first-class change in the V9 OpenSpec lane.

That leaves release-critical concerns spread across governance docs and manual
release steps:

- deterministic gate ordering for Node and Electron ABI handling;
- release evidence sealing and release record lineage;
- immutable RC / GA tag governance;
- RC observation and GA sign-off separation.

## Goal

Create a first-class V9 RC / GA hardening capability that formalizes the
release candidate to GA closeout path as a deterministic, reviewable, and
evidence-backed workflow.

The first implementation slice must reuse the existing release evidence docs,
ABI guard scripts, and closeout surfaces instead of inventing a second release
system.

## Target state

- The RC gate is explicit and repeatable.
- ABI preparation follows a deterministic Node / Electron order.
- Release validation, archive, and record evidence are sealed before tag
  creation.
- RC observation and GA readiness are represented as separate release
  evidence states.
- RC and GA tags remain immutable once published.

## Dependencies

- existing V8 release record and signed package archive docs;
- existing RC observation and GA closeout documentation;
- existing ABI guard scripts and release validation commands;
- existing compliance, workspace, federation, and commercialization evidence;
- WP6 customer validation evidence as the latest frozen pre-release evidence
  chain;
- audit / evidence lineage and repository history.

## POC core loop

1. Freeze the V9 RC candidate scope.
2. Run the deterministic release gate with the Node / Electron ABI order.
3. Execute regression, upgrade, rollback, and customer-equivalent smoke
   evidence checks.
4. Seal the release record, signed package archive, and RC observation facts.
5. Verify GA readiness and release sign-off.
6. Create the immutable GA tag from the signed source.

## RC / GA exit

RC / GA hardening reaches exit when the deterministic release gate, release
record, archive, and tag governance are all sealed and reproducible from the
runtime evidence chain.

## Explicitly out of scope

- new V9 product features;
- continued expansion of WP1 through WP6;
- large architecture rewrites;
- destructive database migrations;
- new billing, settlement, or network-operation models;
- V7 backport work;
- skipping failed tests to force a release;
- tag mutation after publication.
