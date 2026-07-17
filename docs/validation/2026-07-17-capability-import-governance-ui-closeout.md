# Capability Import Governance UI Closeout

- Change: `add-capability-import-governance-ui`
- Date: 2026-07-17
- Status: Implementation PASS / Validation PASS / CLOSED / ARCHIVED / PUSHED
- Archived to: `openspec/changes/archive/2026-07-17-add-capability-import-governance-ui/`

## Scope

This change turns the existing capability import governance contract into a visible product flow on the operator surfaces.

Included:

- skill import preflight in `/management`
- compatibility matrix, permission summary, provenance, rollback, and sourceRefs display
- default-off external source messaging
- viewer mutation blocking
- shared governance matrix display on `/v8/industry-packs` and `/v8/industry-packs/[slug]`
- Playwright coverage for PASS, blocked, and viewer paths

Explicitly excluded:

- trust-signature UI
- publisher identity verification UI
- marketplace UI
- cross-organization capability discovery
- any new runtime or registry layer

## User-visible entry points

- `/management`
- `/v8/industry-packs`
- `/v8/industry-packs/[slug]`

## Interaction chain

1. Operator opens the skill editor in `/management`.
2. The imported JSON bundle is parsed and sent to `/api/agent-skills/import/validate`.
3. The UI renders the compatibility matrix, permission summary, provenance, rollback, sourceRefs, and external-source gate copy.
4. The mutation action remains disabled until the preflight result is PASS.
5. On confirm, the bundle is submitted to `/api/agent-skills/import`.
6. The industry pack surfaces show the same shared governance matrix language.
7. Viewer access is blocked in the UI and mutation buttons remain disabled.

## API and UI state mapping

- `governance.compatibility.status=PASS` enables the confirm path.
- `governance.compatibility.status=FAIL` keeps the blocked reason visible.
- `governance.permissionSummary.canMutate=false` renders a viewer or access-blocked state.
- `sourceType=external` always shows default-off messaging and remains blocked by default.
- `provenanceRef`, `rollbackRef`, and `sourceRefs` are rendered in the review UI.

## Verification

Executed successfully:

- `pnpm typecheck`
- `pnpm build:server`
- `pnpm playwright test e2e/management.spec.ts e2e/v8-industry-packs.spec.ts --project=chromium`
- `pnpm playwright test e2e/v8-industry-packs.spec.ts --project=chromium`
- `git diff --check`

Notes:

- `git diff --check` reported LF/CRLF conversion warnings only; they were accepted warnings and not functional errors.
- The single-file `viewer` Playwright path was verified in the dedicated pack test run.

## Preservation notes

Unrelated workspace changes were left untouched and are still present outside this change:

- `package.json`
- `pnpm-lock.yaml`
- `DESIGN.md`
- `docs/obsidian/`
- `docs/research/`
- `docs/validation/2026-07-17-design-governance-pilot.md`
- `scripts/create-obsidian-daily-note.mjs`
- `scripts/create-obsidian-summary-note.mjs`
- `scripts/sync-obsidian-vault.mjs`

## Commit and push record

- Branch: `develop/v9`
- Remote: `origin/develop/v9`
- Commit SHA: `97e65292`
- Push status: `origin/develop/v9` pushed in this closeout sequence
