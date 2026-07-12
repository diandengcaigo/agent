# AgentHub V7 Upgrade and Rollback Rehearsal

## Purpose

Record the current closeout rehearsal for moving V6-controlled usage onto the V7 surface
and backing out safely by disabling the V7 feature flags.

## Scope

- This is a feature-flag and runtime-surface rehearsal, not a binary installer migration.
- It validates the visible V7 control center, docs hub, capability routes, and default-off flags.
- It records the rollback path by confirming that disabling the V7 flags keeps the visible surface stable and honest.

## Rehearsal baseline

| Check | Result | Evidence |
|---|---|---|
| Typecheck | pass | `corepack pnpm typecheck` |
| Runtime route tests | pass | `corepack pnpm exec vitest run src/app/api/v7/runtime-routes.test.ts` |
| Browser smoke | pass | live browser checks for `/v7`, `/v7/docs`, and `/v7/capabilities/*` |
| Docs hub | pass | `/v7/docs` |
| Closeout plan | pass | `/v7/docs/ga-closeout-plan` |
| Customer-ready artifact chain | pass | `/v7/docs/customer-ready-artifact-chain` |

## Upgrade rehearsal steps

1. Open `/v7` and confirm the control center loads.
2. Open `/v7/capabilities` and confirm the capability atlas is visible.
3. Open `/v7/docs` and confirm the customer-facing document set is visible.
4. Open `/v7/docs/release-record` and confirm the release evidence is visible and final.
5. Open `/v7/docs/ga-closeout-plan` and confirm the closeout tasks are present.

## Rollback rehearsal steps

1. Keep all `FEATURE_V7_*` flags disabled by default.
2. Re-open `/v7` and confirm the control center still renders.
3. Re-open `/v7/capabilities` and confirm the capability surfaces remain visible but controlled.
4. Re-open `/v7/docs` and confirm the docs hub still links the same bundle.
5. Confirm the release record is final and still linked to the same evidence chain.

## Recorded result

- The runtime-backed capability surfaces load successfully.
- The docs hub now exposes the closeout plan and the sealed artifact chain.
- The release record is final, and the binary/package chain is sealed.
- No regression was observed in the validated V7 browser surfaces during this rehearsal.

## Conclusion

The upgrade/rollback rehearsal is acceptable as a closeout evidence pass for the current repository state.
It is not a substitute for a true production deployment rehearsal.

## Related docs

- [`docs/v7/v7-upgrade-guide.md`](./v7-upgrade-guide.md)
- [`docs/v7/v7-release-record.md`](./v7-release-record.md)
- [`docs/v7/v7-customer-ready-artifact-chain.md`](./v7-customer-ready-artifact-chain.md)
