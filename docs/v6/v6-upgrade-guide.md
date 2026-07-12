# AgentHub V6 Upgrade Guide

## Scope

This guide covers upgrading an existing AgentHub deployment onto the V6 GA surface.
It focuses on feature-flag control, validation, and rollback discipline.

## Before you start

- Confirm `pnpm lint` and `pnpm typecheck` pass in the current repo.
- Confirm the V6 control center loads at `/v6`.
- Decide which V6 capabilities should be enabled in the target environment.

## Upgrade steps

1. Review [`docs/v6/v6-customer-ready-pack.md`](./v6-customer-ready-pack.md).
2. Start with all V6 flags disabled.
3. Enable only the required features through environment variables.
4. Verify the `/v6` landing page reflects the intended status.
5. Open the individual capability routes and confirm the planned or active state.
6. Record the validation result in the release record.

## Rollback

1. Disable the V6 feature flags.
2. Re-check the V6 pages to confirm they show the off state.
3. Keep the release record and customer-ready pack intact as evidence.

## Notes

- Planned routes are visible by design.
- Visibility does not imply that the capability is production complete.
- Release acceptance still depends on the broader GA gate and worktree cleanliness.
