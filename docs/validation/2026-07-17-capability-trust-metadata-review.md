# Capability Trust Metadata Review

- Change: `add-capability-trust-metadata`
- Date: 2026-07-17
- Status: Implementation PASS / Unit Validation PASS / Browser Validation PASS

## Scope

This change adds a read-only trust bundle projection to the existing V9
capability surfaces.

Included:

- capability publisher and issuer projection
- artifact digest projection
- verification status and revocation status projection
- evidence refs projection
- version trust chain projection
- shared projection reuse across `/v9/directory` and `/v9/supply-chain`

Explicitly excluded:

- any new signing service
- any new capability runtime or marketplace
- any publish / install / invoke mutation flow
- trust metadata backfill for source records that do not already expose it

## Implementation summary

The implementation introduced a shared trust metadata helper at
`src/server/v9/capability-trust-metadata.ts` and wired it into the V9
directory and supply-chain projection services.

The UI now renders a visible trust bundle in both capability card and selected
detail views, so operators can inspect:

- publisher
- issuer
- digest
- verification state
- revocation state
- evidence ref count
- version chain

## Verification results

Successful:

- `pnpm typecheck`
- `pnpm exec vitest run src/server/v9/supply-chain/supply-chain-service.test.ts src/app/v9/supply-chain/page.test.ts src/app/v9/directory/page.test.ts`
- `pnpm build:server`
- `pnpm playwright test e2e/v9-capability-supply-chain.spec.ts --project=chromium`
- `pnpm playwright test e2e/v9-federated-directory.spec.ts --project=chromium`

Browser validation note:

- the capability supply-chain suite passed after rebuilding the server bundle;
- the federated-directory suite passed in the same rebuilt state;
- the earlier trust-bundle miss was traced to stale server output, not the
  current source tree.

Warnings:

- `git diff --check` emitted LF/CRLF conversion warnings only in the broader
  workspace; no functional error was introduced by those warnings.

## Review notes

The trust metadata slice is intentionally projection-only. It uses the existing
skill registry, industry pack registry, federation trust context, and current
org-scoped surfaces.

The change does not introduce any new runtime, signing service, or mutation
flow. Trust metadata remains a read-only projection over existing source
records.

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
