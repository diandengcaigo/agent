# AgentHub V7.0 GA Release Record

## Release metadata

| Field | Value |
|---|---|
| Release | V7.0 GA |
| Status | final |
| Control surface | `/v7` |
| Docs hub | `/v7/docs` |

## Verification summary

| Check | Status | Evidence |
|---|---|---|
| Lint | pass | `pnpm lint` |
| Typecheck | pass | `pnpm typecheck` |
| Runtime route tests | pass | `corepack pnpm exec vitest run src/app/api/v7/runtime-routes.test.ts` |
| Browser smoke | pass | live browser checks against `/v7`, `/v7/docs`, and the capability routes |
| Browser runtime | pass | live browser checks against `/v7/capabilities/*` |
| Customer-ready artifact chain | pass | `docs/v7/v7-customer-ready-artifact-chain.md` |
| Upgrade / rollback rehearsal | pass | `docs/v7/v7-upgrade-rollback-rehearsal.md` |
| Desktop / container package evidence | pass | `C:\Users\luo13\Downloads\v7-packaging-evidence\evidence.json` |
| Signed package archive | pass | `C:\Users\luo13\Downloads\v7-packaging-evidence\v7-release-archive.zip` |
| Support bundle | pass | `C:\Users\luo13\Downloads\v7-packaging-evidence\v7-support-bundle.zip` |
| Partner onboarding evidence | pass | `docs/v7/v7-partner-onboarding-evidence.md` |
| Federation runtime hardening | pass | `docs/v7/v7-federation-runtime-hardening.md` |
| Helm packaging boundary | pass | `charts/agenthub`, `/api/helm-chart-gate`, `/api/helm-chart-deploy` |
| Docs markdown render | pass | `/v7/docs/release-note`, `/v7/docs/release-manifest` |
| Agent cards runtime | pass | `/v7/capabilities/agent-cards` |
| Trust contract runtime | pass | `/v7/capabilities/trust-contract` |
| Multi-cluster runtime | pass | `/v7/capabilities/multi-cluster` |
| Auto router runtime | pass | `/v7/capabilities/auto-router` |
| Protocol lab runtime | pass | `/v7/capabilities/protocol-lab` |
| Global event fabric runtime | pass | `/v7/capabilities/global-event-fabric` |
| Trusted marketplace runtime | pass | `/v7/capabilities/trusted-marketplace` |
| Sovereign data runtime | pass | `/v7/capabilities/sovereign-data` |
| Control center | pass | `/v7` |
| Capability hub | pass | `/v7/capabilities` |
| Docs hub | pass | `/v7/docs` |

## Open items

- None

## Sign-off

This record is final. The remaining workspace noise is outside the V7 release package and has been accepted separately.

## Related docs

- [`docs/v7/v7-ga-closeout-plan.md`](./v7-ga-closeout-plan.md)
- [`docs/v7/v7-customer-ready-artifact-chain.md`](./v7-customer-ready-artifact-chain.md)
- [`docs/v7/v7-upgrade-rollback-rehearsal.md`](./v7-upgrade-rollback-rehearsal.md)
- [`docs/v7/v7-federation-runtime-hardening.md`](./v7-federation-runtime-hardening.md)
