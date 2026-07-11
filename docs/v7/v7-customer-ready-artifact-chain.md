# AgentHub V7 Customer-Ready Artifact Chain

## Purpose

This document defines the sealed customer-ready documentation chain for V7.
It distinguishes the sealed documentation bundle from the captured binary/package chain.

## Sealed documentation chain

| Artifact | Status | Evidence |
|---|---|---|
| Release note | sealed | [`docs/v7/v7-release-note.md`](./v7-release-note.md) |
| Release record | sealed for closeout review | [`docs/v7/v7-release-record.md`](./v7-release-record.md) |
| Release manifest | sealed | [`docs/v7/v7-release-manifest.md`](./v7-release-manifest.md) |
| GA closeout plan | sealed | [`docs/v7/v7-ga-closeout-plan.md`](./v7-ga-closeout-plan.md) |
| Customer-ready pack | sealed | [`docs/v7/v7-customer-ready-pack.md`](./v7-customer-ready-pack.md) |
| Upgrade guide | sealed | [`docs/v7/v7-upgrade-guide.md`](./v7-upgrade-guide.md) |
| Ops runbook | sealed | [`docs/v7/v7-ops-runbook.md`](./v7-ops-runbook.md) |
| Security guide | sealed | [`docs/v7/v7-security-guide.md`](./v7-security-guide.md) |
| Onboarding kit | sealed | [`docs/v7/v7-onboarding-kit.md`](./v7-onboarding-kit.md) |
| Partner onboarding evidence | sealed | [`docs/v7/v7-partner-onboarding-evidence.md`](./v7-partner-onboarding-evidence.md) |
| Federation runtime hardening | sealed | [`docs/v7/v7-federation-runtime-hardening.md`](./v7-federation-runtime-hardening.md) |
| Federation overview | sealed | [`docs/v7/v7-federation-overview.md`](./v7-federation-overview.md) |

## Captured package chain

| Artifact | Status | Notes |
|---|---|---|
| Helm packaging boundary | sealed | `charts/agenthub`, `/api/helm-chart-gate`, and `/api/helm-chart-deploy` now define the chart boundary. |
| Signed package archive | captured | `C:\Users\luo13\Downloads\v7-packaging-evidence\v7-release-archive.zip` |
| Support bundle | captured | `C:\Users\luo13\Downloads\v7-packaging-evidence\v7-support-bundle.zip` |

## Packaging evidence

| Artifact | Status | Evidence |
|---|---|---|
| Source package zip | captured | `C:\Users\luo13\Downloads\v7-packaging-evidence\V7_Packaging_Evidence-v1-dep_packevidence1-source.zip` |
| Container package zip | captured | `C:\Users\luo13\Downloads\v7-packaging-evidence\V7_Packaging_Evidence-v1-dep_packevidence1-container.zip` |
| Evidence manifest | captured | `C:\Users\luo13\Downloads\v7-packaging-evidence\evidence.json` |

## Seal criteria

The documentation chain can be treated as sealed when:

1. The docs are linked from the V7 hub.
2. The release record references the same verification evidence.
3. The customer-ready pack points at the same set of documents.
4. The remaining runtime/package artifacts are explicitly marked captured or sealed.

## Notes

- "Sealed" here means the documentation bundle is stable enough to review and ship as evidence.
- It means the release archive and support bundle have been captured for review.
- The source/container package evidence was captured from the deployment-service chain, and the Helm packaging boundary is now a separate sealed chart scaffold.
- The upgrade and rollback rehearsal evidence lives in the dedicated rehearsal note.

## Related docs

- [`docs/v7/v7-upgrade-rollback-rehearsal.md`](./v7-upgrade-rollback-rehearsal.md)
- [`docs/v7/v7-ga-closeout-plan.md`](./v7-ga-closeout-plan.md)
