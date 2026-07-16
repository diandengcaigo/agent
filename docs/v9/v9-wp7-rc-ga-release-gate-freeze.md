# AgentHub V9 WP7 RC / GA Release Gate Freeze

## Freeze status

| Field | Value |
|---|---|
| Work Package | WP7 — RC / GA Hardening |
| RC / GA Release Gate Freeze | COMPLETE |
| Scope Intake | COMPLETE |
| Reuse Audit | COMPLETE |
| OpenSpec Change | `add-v9-rc-ga-hardening` |
| OpenSpec Status | CREATED |
| OpenSpec Validation | NOT STARTED |
| Implementation Readiness | NOT STARTED |
| Feature Branch | NOT CREATED |
| RC / GA Execution | NOT STARTED |
| Branch Head | `a095af2c` |

## Frozen release gates

The WP7 RC / GA hardening lane is frozen to the following deterministic
sequence:

1. `corepack pnpm sqlite:ensure:node`
2. Node-side validation runs
3. `corepack pnpm sqlite:ensure:electron`
4. `corepack pnpm build`
5. `corepack pnpm exec playwright test`
6. `git diff --check`
7. `git status`
8. RC observation review
9. GA readiness review
10. GA sign-off
11. Immutable tag creation
12. Post-tag release record sealing

## Frozen evidence requirements

- Release validation order must remain deterministic.
- Node ABI preparation must occur before Node-owned validation.
- Electron ABI preparation must occur before Electron-owned build or smoke
  validation.
- Release evidence must include regression, smoke, archive, and release record
  lineage.
- RC observation facts must remain distinct from GA sign-off facts.
- Immutable tags must not be moved after publication.
- Post-tag release records must be sealed from the signed source and release
  evidence chain.

## Frozen ABI controls

- The `better-sqlite3` Node / Electron ABI sequence remains part of the
  release baseline.
- No manual bypass of the Node / Electron preparation order is allowed.
- ABI rebuilds remain evidence-backed release control actions, not feature
  work.

## Frozen RC observation

- RC observation exists as a separate release evidence state.
- RC observation must capture release-critical issues, customer smoke results,
  package verification, and accepted exclusions.
- RC observation does not authorize GA sign-off by itself.

## Frozen GA sign-off

- GA sign-off remains a separate release approval state.
- GA sign-off requires the deterministic release gate and RC observation
  evidence to be sealed.
- GA sign-off does not permit tag mutation after publication.

## Frozen tag governance

- RC and GA tags are immutable once published.
- Tag movement, deletion, or backfill is prohibited.
- The final GA tag must be created only after readiness and sign-off are
  sealed.

## Frozen release record

- The post-tag release record must capture the signed release evidence.
- The record must remain reproducible from the repository history.
- The release record is the canonical post-tag closeout surface.

## Frozen scope

- Deterministic release gate sequencing.
- Node / Electron ABI preparation order.
- Release validation order and evidence sealing.
- RC observation and GA sign-off evidence separation.
- Immutable tag creation and post-tag record sealing.

## Frozen out of scope

- New V9 product features.
- New runtime creation.
- Billing, settlement, or network operations expansion.
- Payment, bank, invoice, or tax systems.
- New release runtime or archive system.
- Any RC / GA execution before the freeze is complete.
- Any OpenSpec creation before this freeze is recorded.

## Freeze decision

The WP7 RC / GA release gate is frozen for OpenSpec creation.

## Next gate

The next permitted step is WP7 OpenSpec validation, followed by implementation
readiness only after the frozen release-control boundary is preserved.
