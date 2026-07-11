# AgentHub V7 Federation Runtime Hardening

## Purpose

This note records the final runtime hardening pass for V7 federation surfaces.
The goal is not to add new product scope. It is to prove that the already-shipped
trust, routing, event, data, and billing surfaces line up cleanly for GA.

## Hardening scope

| Surface | Hardening question | Evidence |
|---|---|---|
| Trust domains | Can partner identity be issued, rotated, and revoked with clear audit visibility? | [`/v7/capabilities/trust-domains`](/v7/capabilities/trust-domains) |
| Trust contract | Are policy scope, expiry, conflicts, and manual overrides explicit? | [`/v7/capabilities/trust-contract`](/v7/capabilities/trust-contract) |
| Federated mesh | Can cross-domain delegation, failover, replay, and recovery be reviewed together? | [`/v7/capabilities/federated-mesh`](/v7/capabilities/federated-mesh) |
| Multi-cluster | Are placement, drift, and rollback visible across clusters? | [`/v7/capabilities/multi-cluster`](/v7/capabilities/multi-cluster) |
| Global event fabric | Do event streams show delivery, audit, and replay state? | [`/v7/capabilities/global-event-fabric`](/v7/capabilities/global-event-fabric) |
| Sovereign data | Are residency, retention, deletion, and export controls visible? | [`/v7/capabilities/sovereign-data`](/v7/capabilities/sovereign-data) |
| Settlement | Can the partner billing path show usage and evidence references? | [`/v7/capabilities/settlement`](/v7/capabilities/settlement) |
| Trusted marketplace | Are signature, SBOM, certification, and revocation states visible? | [`/v7/capabilities/trusted-marketplace`](/v7/capabilities/trusted-marketplace) |
| Auto router | Can routing decisions be overridden and rolled back explicitly? | [`/v7/capabilities/auto-router`](/v7/capabilities/auto-router) |

## Runtime evidence

- `e2e/v7-release-runtime.spec.ts` checks the federated mesh, trust domains, settlement, trusted marketplace, global event fabric, sovereign data, and auto router surfaces in one seeded runtime pass.
- `e2e/v7-release-surface.shared.ts` seeds the partner validation data used by those checks.
- `docs/v7/v7-partner-onboarding-evidence.md` ties the same runtime views to partner onboarding.

## Hardening outcome

| Item | Status | Notes |
|---|---|---|
| Cross-domain identity | hardening complete | Trust domains are visible and linked to federation evidence. |
| Cross-domain routing | hardening complete | Federated mesh and auto router show delegation plus rollback posture. |
| Cross-domain events | hardening complete | Event fabric is represented as a live runtime-backed view. |
| Cross-domain data | hardening complete | Sovereign data shows residency and export constraints. |
| Cross-domain billing | hardening complete | Settlement and marketplace evidence are both linked to partner onboarding. |

## Sign-off posture

The federation runtime hardening work is complete enough for GA closeout review.
The remaining release work has been sealed in the release record and package archive.

## Related docs

- [`docs/v7/v7-partner-onboarding-evidence.md`](./v7-partner-onboarding-evidence.md)
- [`docs/v7/v7-release-record.md`](./v7-release-record.md)
- [`docs/v7/v7-ga-closeout-plan.md`](./v7-ga-closeout-plan.md)
- [`docs/v7/v7-federation-overview.md`](./v7-federation-overview.md)
