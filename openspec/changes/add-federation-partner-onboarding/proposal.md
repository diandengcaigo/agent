# Proposal: Federation and partner onboarding

## Problem

V8 can already capture settlement, compliance, workspace, and commercialization
evidence, but it still lacks a first-class capability for onboarding federation
partners with explicit trust boundaries.

That leaves trust, partner evidence, and runtime boundary checks scattered
across adjacent surfaces instead of one governed onboarding lane.

## Goal

Create a controlled federation and partner onboarding capability that lets an
operator validate partner trust evidence, onboard a partner into a scoped
runtime boundary, and record the evidence chain for later review.

This scope intake is provisional and inferred from the V8 execution sequence.
The first implementation slice should stay within the existing identity,
workspace, compliance, and commercialization surfaces and avoid inventing a
parallel federation runtime.

## Target state

- Partner onboarding is org-scoped, evidence-backed, and auditable.
- Trust checks and runtime boundary checks are explicit before activation.
- Partner evidence is queryable from the runtime surface that produced it.
- No cross-organization sharing or automatic partner activation is introduced.

## Dependencies

- existing organization and RBAC boundaries;
- existing compliance and evidence packaging surfaces;
- existing workspace and review surfaces;
- existing commercialization and commercial evidence surfaces;
- supporting reuse from WP6, WP7, WP9, and WP10.

## POC core loop

1. Open the federation surface for an organization.
2. Inspect a partner candidate and its trust evidence.
3. Validate the runtime boundary and partner permissions.
4. Onboard the partner into the selected org scope with human confirmation.
5. Record the resulting evidence and lineage.
6. Revoke or suspend the partner and confirm the boundary remains sealed.

## Beta exit

Federation and partner onboarding reaches Beta when at least one successful
partner onboarding end-to-end flow is proven with trust evidence, runtime
boundary checks, and revocation or suspension coverage.

## Explicitly out of scope

- partner marketplace or public partner registry;
- automatic federation or silent onboarding;
- cross-organization partner sharing;
- partner billing or settlement products;
- a new identity provider runtime;
- V7 backport work.
