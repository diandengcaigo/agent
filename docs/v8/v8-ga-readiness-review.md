# AgentHub V8 GA Readiness Review

## Status

- Decision: `APPROVED`
- Candidate branch: `feature/v8-wp12-release-hardening`
- Candidate commit: `de6c6fc1`
- Release target: `v8.0.0-rc.1`
- RC sign-off state: `READY TO SEAL`

## Readiness criteria

| Check | Result | Evidence |
|---|---|---|
| RC Observation | PASS | `docs/v8/v8-rc-observation-record.md` |
| Deterministic ABI Gate | PASS | `pnpm gate:v8:rc` |
| Full Local Release Gate | PASS | `docs/v8/v8-validation-ledger.md` |
| Upgrade / Rollback Rehearsal | PASS | `docs/v8/v8-upgrade-rollback-rehearsal.md` |
| Customer Smoke | PASS | `e2e/v8-release-smoke.spec.ts` |
| Package Verification | PASS | `pnpm electron:build` |
| V8 Playwright Suite | PASS | `pnpm exec playwright test --config=playwright.v8.config.ts --reporter=line` |
| Production Audit | PASS | `pnpm audit --prod --registry=https://registry.npmjs.org/` |
| Workspace | CLEAN | `git status --short` |

## Accepted exclusions

- `6` legacy queue E2E skips remain accepted.
- Dev-only Electron / build-tool advisories remain tracked separately and do not block release.

## Decision

`APPROVED`

The V8 RC candidate is ready for final sign-off once the archive and tag steps are sealed.

## Related docs

- [`docs/v8/v8-rc-observation-record.md`](./v8-rc-observation-record.md)
- [`docs/v8/v8-validation-ledger.md`](./v8-validation-ledger.md)
- [`docs/v8/v8-upgrade-rollback-rehearsal.md`](./v8-upgrade-rollback-rehearsal.md)
