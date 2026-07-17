# Proposal: Capability Trust Metadata

## Problem

AgentHub already projects capability trust and provenance hints across the V9
directory and supply-chain surfaces, but the current views stop at
high-level status labels.

That leaves operators without the concrete trust metadata needed to inspect a
capability quickly:

- who published or issued the capability;
- which digest or manifest fingerprint identifies the source version;
- how the current version was verified;
- whether the version is active or revoked;
- which evidence refs and parent versions form the trust chain.

## Goal

Add a read-first capability trust metadata projection on top of the existing V8
skill, federation, industry pack, and trusted marketplace surfaces.

The first slice should keep the scope narrow:

- surface publisher and issuer separately where available;
- expose digest, verification status, revocation status, evidence refs, and
  version trust chain;
- reuse existing capability projection pages;
- keep all trust metadata read-only and projection-only;
- avoid introducing any new runtime, marketplace, or signing system.

## Target state

- `/v9/supply-chain` can explain capability trust metadata in a detail view.
- `/v9/directory` can show the same metadata in its capability projection.
- Existing registries remain the source of truth.
- The projection remains org-scoped, default-off when the parent surface is
  gated, and read-only by default.

## Dependencies

- existing V9 directory and supply-chain projection surfaces;
- existing V8 skill registry and industry pack registry records;
- existing federation trust and evidence surfaces;
- existing trusted marketplace metadata for digest / revocation conventions;
- existing audit, feature flag, and org isolation boundaries.

## POC core loop

1. Open a capability projection.
2. Inspect publisher, issuer, digest, and verification status.
3. Review evidence refs and version trust chain.
4. Confirm revocation state and read-only behavior.
5. Verify the projection does not imply a new publish or install runtime.

## Beta target

The second stage may enrich trust evidence and publisher identity, but it must
stay separate from mutation workflows and any broader marketplace work.

## Exit criteria

- Capability trust metadata is visible in the intended V9 projection surfaces.
- Trust metadata is derived from existing sources, not a new registry.
- No new runtime or signing service is introduced.
- Revocation and verification states remain read-only projection signals.

## Explicitly out of scope

- capability publish workflows;
- install or invoke execution flows;
- new signing infrastructure;
- external publisher onboarding;
- marketplace or registry replacement;
- settlement, reputation, or metering.
