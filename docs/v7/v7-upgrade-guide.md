# AgentHub V7 Upgrade Guide

## Scope

Upgrade guidance for moving from the V6-controlled release surface onto V7.

## Steps

1. Review the V7 customer-ready pack.
2. Start with all `FEATURE_V7_*` flags disabled.
3. Enable only the capabilities needed for the target environment.
4. Validate `/v7` and the selected capability routes.
5. Capture the results in the release record.

## Rollback

1. Turn the feature flags back off.
2. Confirm the capability pages show `OFF`.
3. Keep the release record and docs untouched as evidence.

## Notes

- V7 planned pages remain visible by design.
- Visibility is not equivalent to production readiness.
- The upgrade / rollback rehearsal evidence lives in [`docs/v7/v7-upgrade-rollback-rehearsal.md`](./v7-upgrade-rollback-rehearsal.md).
- The sealed customer-ready bundle is indexed in [`docs/v7/v7-customer-ready-artifact-chain.md`](./v7-customer-ready-artifact-chain.md).
