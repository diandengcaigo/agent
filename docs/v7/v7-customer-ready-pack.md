# AgentHub V7 Customer-Ready Pack

## Purpose

Minimum customer-facing package for V7 delivery.

## Package contents

| Item | Status | Notes |
|---|---|---|
| Desktop / container / Helm | planned | Must be tied to the actual release artifact chain. |
| Release note | ready | See `docs/v7/v7-release-note.md`. |
| Release record | ready | See `docs/v7/v7-release-record.md`. |
| Upgrade guide | planned | Requires a concrete V6→V7 procedure. |
| Ops runbook | planned | Must cover startup, health, and rollback. |
| Security guide | planned | Must cover identity, audit, and secrets. |
| Onboarding kit | planned | Must cover first-run and partner intake. |
| Federation overview | planned | Must explain trusted mesh boundaries. |

## GA exit criteria

1. UI surfaces exist for release control, capabilities, and docs.
2. Feature flags are visible and controllable.
3. Validation commands pass.
4. Planned items are clearly labeled as planned.
5. A release record is present and linked.

## Related docs

- [`docs/v7/v7-release-note.md`](./v7-release-note.md)
- [`docs/v7/v7-release-record.md`](./v7-release-record.md)
