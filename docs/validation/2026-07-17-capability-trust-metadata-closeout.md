# Capability Trust Metadata Closeout

- Change: `add-capability-trust-metadata`
- Date: 2026-07-17
- Status: CLOSED / READY FOR ARCHIVE

## Closeout summary

This change adds a read-only capability trust metadata projection to the V9
directory and supply-chain surfaces.

The projection now surfaces:

- publisher
- issuer
- artifact digest
- verification status
- revocation status
- evidence refs
- version trust chain

The implementation stays within the existing AgentHub surface model:

- no new runtime
- no new signing service
- no new mutation flow
- no new marketplace boundary
- no new auth or audit model

## Validation

Successful:

- `pnpm typecheck`
- `pnpm exec vitest run src/server/v9/supply-chain/supply-chain-service.test.ts src/app/v9/supply-chain/page.test.ts src/app/v9/directory/page.test.ts`
- `pnpm build:server`
- `pnpm playwright test e2e/v9-capability-supply-chain.spec.ts --project=chromium`
- `pnpm playwright test e2e/v9-federated-directory.spec.ts --project=chromium`

Notes:

- The first Chromium pass surfaced a stale-build symptom where `Trust bundle`
  was not visible in the supply-chain detail view.
- Rebuilding the server bundle resolved that mismatch and both Chromium
  projections passed afterwards.
- `git diff --check` emitted LF/CRLF accepted warnings in the wider worktree; no
  functional regression was introduced by those warnings.

## Scope boundaries

Explicitly out of scope for this change:

- capability publish workflows
- install or invoke execution flows
- new signing infrastructure
- external publisher onboarding
- marketplace or registry replacement
- settlement, reputation, or metering

## Preservation notes

Unrelated workspace changes were left untouched and remain outside this change:

- `package.json`
- `pnpm-lock.yaml`
- `DESIGN.md`
- `docs/obsidian/`
- `docs/research/`
- `docs/validation/2026-07-17-design-governance-pilot.md`
- `scripts/create-obsidian-daily-note.mjs`
- `scripts/create-obsidian-summary-note.mjs`
- `scripts/sync-obsidian-vault.mjs`
