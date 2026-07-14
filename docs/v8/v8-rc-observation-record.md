# AgentHub V8 RC Observation Record

## Baseline

- Branch: `feature/v8-wp12-release-hardening`
- Candidate commit: `de6c6fc1`
- Scope: `WP1–WP11 FROZEN`
- OpenSpec: `add-v8-rc-ga-hardening`
- Execution window: `2026-07-14`

## Purpose

This record captures the RC observation evidence for V8 hardening after the deterministic gate, release hardening validation, upgrade / rollback rehearsal, and customer smoke runs.

## Observation summary

| Check | Result | Evidence |
|---|---|---|
| P0 Open | 0 | `docs/v8/v8-validation-ledger.md` |
| P1 Open | 0 | `docs/v8/v8-validation-ledger.md` |
| Accepted exclusions | 6 legacy queue skips | deterministic gate baseline |
| Customer smoke | PASS | `e2e/v8-release-smoke.spec.ts` |
| Upgrade / rollback | PASS | `docs/v8/v8-upgrade-rollback-rehearsal.md` |
| Package verification | PASS | `pnpm electron:build` |
| Production audit | PASS | `pnpm audit --prod --registry=https://registry.npmjs.org/` |
| Workspace | CLEAN | `git status --short` |

## Conclusion

`PASS`

The observation set shows no open P0 or P1 blockers, the accepted exclusions remain controlled, and the V8 customer smoke and upgrade / rollback posture are both green.

## Related docs

- [`docs/v8/v8-validation-ledger.md`](./v8-validation-ledger.md)
- [`docs/v8/v8-upgrade-rollback-rehearsal.md`](./v8-upgrade-rollback-rehearsal.md)
- [`docs/v8/v8-release-record.md`](./v8-release-record.md)
