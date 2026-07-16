# AgentHub V9 WP7 Hardening Gate Evidence

## Baseline

| Field | Value |
|---|---|
| Work Package | WP7 — RC / GA Hardening |
| Branch | `feature/v9-wp7-rc-ga-hardening` |
| Upstream | `origin/feature/v9-wp7-rc-ga-hardening` |
| Source Baseline | `3e88d6c0` |
| OpenSpec Change | `add-v9-rc-ga-hardening` |

## Purpose

This record captures the first implementation slice for the WP7 release-control
lane. The slice solidifies the deterministic hardening gate entrypoint, ABI
order, workspace checks, and evidence boundaries.

## Gate surface

| Check | Status | Evidence |
|---|---|---|
| V9 hardening gate entrypoint | implemented | `scripts/run-v9-rc-ga-hardening.mjs` |
| V9 command alias | implemented | `package.json` |
| Gate order test | implemented | `scripts/run-v9-rc-ga-hardening.test.mjs` |
| ABI sequencing | implemented | `scripts/run-v9-rc-ga-hardening.mjs` |
| Workspace diff / clean checks | implemented | `scripts/run-v9-rc-ga-hardening.mjs` |

## Validation

| Check | Status | Evidence |
|---|---|---|
| Gate order test | PASS | `corepack pnpm vitest run src/server/v9/rc-ga-hardening-gate.test.ts --maxWorkers=1` |
| Hardening gate orchestration | PASS | `node scripts/run-v9-rc-ga-hardening.mjs --allow-dirty` |
| Node ABI first | PASS | `node scripts/run-v9-rc-ga-hardening.mjs --allow-dirty` |
| Electron ABI before build | PASS | `node scripts/run-v9-rc-ga-hardening.mjs --allow-dirty` |
| Build / diff evidence | PASS | `node scripts/run-v9-rc-ga-hardening.mjs --allow-dirty` |

## Evidence boundaries

- RC tag creation is forbidden in this slice.
- RC observation is forbidden in this slice.
- GA sign-off is forbidden in this slice.
- Immutable release tag mutation is forbidden in this slice.
- Release record mutation is forbidden in this slice.

## Outcome

This slice is limited to deterministic hardening orchestration and evidence
capture for the release-control lane. It does not authorize RC / GA execution.
