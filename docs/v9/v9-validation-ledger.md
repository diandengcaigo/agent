# AgentHub V9 Validation Ledger

## Purpose

Tracks the validation baseline that WP0 freezes before any V9 implementation work starts.

## Current status

| Field | Value |
|---|---|---|
| Validation Baseline | APPROVED |
| V9 Activation | APPROVED — WP0 IN PROGRESS |
| V9 Implementation | NOT STARTED |
| develop/v9 | CREATED |
| ABI Risk | OPEN — CONTROLLED |

## Validation entries

| Entry ID | Validation Item | Status | Required Evidence | Owner Document |
|---|---|---|---|---|
| VL-001 | Approved baseline commit matches `develop/v8` HEAD before branch creation | PASS | `git switch develop/v8`, `git status`, `git rev-parse HEAD` | [`docs/v9/v9-wp0-activation-record.md`](./v9-wp0-activation-record.md) |
| VL-002 | Branch creation uses the exact approved baseline commit | PASS | `git switch -c develop/v9 106dc71b68c3c8b28abe328f6cf25de46794f97b` | [`docs/v9/v9-wp0-activation-record.md`](./v9-wp0-activation-record.md) |
| VL-003 | Remote branch push completes successfully | PENDING | `git push -u origin develop/v9` | [`docs/v9/v9-wp0-activation-record.md`](./v9-wp0-activation-record.md) |
| VL-004 | ABI validation order is frozen | PASS | Validation baseline section | [`docs/v9/v9-wp0-activation-record.md`](./v9-wp0-activation-record.md) |
| VL-005 | No business runtime or later WP OpenSpec is introduced early | PENDING | Branch history and doc review | [`docs/v9/v9-wp0-activation-record.md`](./v9/v9-wp0-activation-record.md) |

## Validation order

WP0 freezes the following order and does not permit reordering without a change-control review:

```text
pnpm sqlite:ensure:node
→ Node tests
→ pnpm electron:rebuild
→ build
→ Playwright
```

## ABI control

The `better-sqlite3` Node / Electron ABI drift risk remains controlled but open until WP7 release hardening confirms the final runtime package.

## Closure rule

The validation ledger may close WP0 only when:

- The branch was created from the approved baseline commit.
- The branch was pushed.
- The workspace is clean.
- The validation baseline is frozen.
- The activation record is updated to show WP0 complete.
