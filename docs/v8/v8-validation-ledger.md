# AgentHub V8 Validation Ledger

## Purpose

This ledger captures the baseline validation that must hold before any V8
functionality is allowed to advance beyond activation.

## Baseline validation

| Check | Result | Evidence |
|---|---|---|
| Typecheck | PASS | `pnpm typecheck` |
| Lint | PASS | `pnpm lint` |
| Tests | PASS | `pnpm test` |
| Build | PASS | `pnpm build` |
| Playwright | PASS | `pnpm exec playwright test --reporter=line` |
| Production audit | PASS | `pnpm audit --prod --registry=https://registry.npmjs.org/` |
| Diff check | PASS | `git diff --check` |
| Workspace | CLEAN | `git status --short` |

## Acceptance baseline

| Metric | Value | Notes |
|---|---|---|
| Test files | 148 | No unexplained reduction from the V7.0.2 baseline. |
| Tests passed | 770 | Baseline retained. |
| Skipped tests | 6 | Legacy queue E2E exclusions remain accepted. |
| Playwright passed | 30 | Existing accepted exclusions remain intact. |
| Production vulnerabilities | 0 | No known runtime production vulnerabilities. |

## Validation rules

- Baseline validation must stay at least as strong as the V7.0.2 gate.
- The 6 legacy queue skips remain excluded unless a separate maintenance task reopens them.
- Dev-only and build-tooling advisories may be tracked, but they do not block V8 activation when production audit is clean.
- Any regression in typecheck, lint, tests, build, or Playwright is a stop sign before WP1.

## WP5 First POC validation

| Check | Result | Evidence |
|---|---|---|
| Simulation Mode | READ-ONLY | `/v8/simulation` reads from project workspace snapshots only. |
| Organization Isolation | PASS | Snapshot capture and result lookup are organization-scoped. |
| Deterministic Execution | PASS | `src/server/v8/simulation/simulation-service.test.ts` |
| Baseline Comparison | PASS | `/v8/simulation` result comparison panel |
| Targeted Unit Test | PASS | `pnpm exec vitest run src/server/v8/simulation/simulation-service.test.ts` |
| Targeted E2E | PASS | `pnpm exec playwright test e2e/v8-simulation.spec.ts --reporter=line` |
| Typecheck / Lint / Build | PASS | `pnpm typecheck`, `pnpm lint`, `pnpm build` |
| ABI Recovery | CONTROLLED | `pnpm rebuild better-sqlite3`, `pnpm electron:rebuild` |

## Gate order

1. Baseline validation
2. POC validation
3. Alpha validation
4. Beta validation
5. RC validation
6. GA closeout validation

## Related docs

- [`docs/v8/v8-activation-record.md`](./v8-activation-record.md)
- [`docs/v8/v8-implementation-ledger.md`](./v8-implementation-ledger.md)
- [`docs/v8/v8-risk-register.md`](./v8-risk-register.md)
- [`docs/v8/v8-master-execution-plan.md`](./v8-master-execution-plan.md)
