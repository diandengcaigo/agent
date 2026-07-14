# Proposal: Federated Capability Supply Chain

## Problem

AgentHub already ships skill evolution and industry pack registry surfaces, but
they remain separated as two adjacent capabilities instead of one federated
supply chain boundary.

That makes the V9 supply-chain line hard to govern:

- skill and pack source truth are documented separately even though partner
  publication, provenance, and eligibility need a shared review boundary;
- lifecycle, trust, approval, and provenance data are visible, but the
  cross-organization projection is not described as one first-class capability;
- it is easy to confuse the existing registry surfaces with a new runtime or a
  marketplace-style distribution layer.

## Goal

Create a first-class V9 capability that projects federated skill and industry
pack supply-chain state without duplicating the underlying registries or
introducing a new runtime.

The first POC should focus on:

- partner submission and source declaration;
- skill and industry pack provenance projection;
- approval and publish eligibility projection;
- lifecycle and revocation projection;
- org-safe discovery and audit lineage;
- default-off access gating.

## Target state

- Existing V8 skill and pack registries remain the source of truth.
- The V9 surface is the canonical place to inspect supply-chain projection.
- Partner and org access remain scoped by existing authorization controls.
- No separate skill runtime, pack runtime, install runtime, or marketplace is
  introduced.

## Dependencies

- existing skill registry and usage-tracking surfaces;
- existing industry pack registry and installation evidence;
- existing federation partner identity and trust review surfaces;
- existing org / RBAC / RLS boundaries;
- existing audit and evidence lineage;
- existing feature flag infrastructure;
- supporting reuse from the WP1 directory projection foundation.

## POC core loop

1. Open the supply-chain surface for an organization.
2. Inspect partner-submitted skill and pack projections.
3. Review source, version, and provenance metadata.
4. Confirm publish, install, and invoke eligibility projections.
5. Confirm lifecycle, suspend, and revoke visibility.
6. Capture evidence lineage for review or release.

## Beta target

The second stage should keep the same source-of-truth boundaries while adding
controlled lifecycle updates, stronger provenance metadata, and broader
validation coverage.

## Exit criteria

- Supply-chain projection is available behind default-off gating.
- Skill and pack registries remain the authoritative sources.
- No new runtime or marketplace behavior is introduced.
- Org isolation, trust projection, and lineage remain queryable.

## Explicitly out of scope

- new skill execution runtime;
- new industry pack runtime;
- installation runtime;
- approval runtime;
- artifact runtime;
- remote execution;
- usage metering;
- settlement;
- open marketplace;
- arbitrary third-party code installation;
- V7 backport work.
