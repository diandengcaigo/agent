# AgentHub V7 Partner Onboarding Evidence

## Purpose

This document captures the partner-facing evidence used to keep the V7 release record honest.
It focuses on trust, billing, certification, and the runtime surfaces that show a partner can
be onboarded without hand-waving the release boundary.

## Evidence flow

| Step | Surface | Evidence |
|---|---|---|
| Trust domain issuance | [`/v7/capabilities/trust-domains`](/v7/capabilities/trust-domains) | Source and target trust domains are seeded and visible in the runtime page. |
| Cross-domain delegation | [`/v7/capabilities/federated-mesh`](/v7/capabilities/federated-mesh) | Delegation chain and route status are visible for the browser validation partner. |
| Billing / settlement | [`/v7/capabilities/settlement`](/v7/capabilities/settlement) | Settlement records show the partner name and evidence reference. |
| Certification / marketplace | [`/v7/capabilities/trusted-marketplace`](/v7/capabilities/trusted-marketplace) | Signed and revoked partner packages are both visible, proving the onboarding boundary is honest. |

## Captured runtime evidence

- `Browser Validation Partner` appears in the protocol hub, settlement, and marketplace runtime views.
- `Browser Validation Source Trust` and `Browser Validation Target Trust` appear in the trust domain view.
- `browser-validation-evidence` appears in the settlement view as the evidence reference.
- `Browser Validation Connector Pack` appears as a signed marketplace entry.
- `Partner Adapter Draft` appears as a revoked marketplace entry after review.

## Validation chain

The evidence is backed by the seeded browser validation data used in `e2e/v7-release-runtime.spec.ts` and `e2e/v7-release-surface.shared.ts`.

That chain demonstrates the partner path across trust, routing, billing, and certification.

## Sign-off posture

| Item | Status | Notes |
|---|---|---|
| Partner onboarding evidence | sealed | Runtime views and seeded data are both visible. |
| Release record alignment | pass | The release record can reference this doc as evidence. |
| Remaining scope | none | Release sign-off is complete and the residual workspace noise is accepted separately. |

## Related docs

- [`docs/v7/v7-onboarding-kit.md`](./v7-onboarding-kit.md)
- [`docs/v7/v7-release-record.md`](./v7-release-record.md)
- [`docs/v7/v7-ga-closeout-plan.md`](./v7-ga-closeout-plan.md)
- [`docs/v7/v7-federation-overview.md`](./v7-federation-overview.md)
