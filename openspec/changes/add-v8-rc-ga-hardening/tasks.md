# Tasks: RC / GA hardening

## Release gate hardening

- [x] Bind WP12 to the V8 implementation ledger.
- [x] Confirm the RC / GA hardening route, release record, and archive docs as the canonical closeout surfaces.
- [x] Freeze WP1–WP11 scope.
- [x] Freeze scope to deterministic release gates, evidence sealing, and tag governance only.
- [x] Document the ABI gate order and release validation sequence.
- [x] Document the release record, archive, and tag lineage model.
- [x] Document upgrade, rollback, smoke, and security evidence boundaries.
- [x] Add or update focused release-gate coverage if gaps remain.
- [x] Add `pnpm gate:v8:rc` as the deterministic release-gate entrypoint.
- [x] Confirm new features are forbidden during RC / GA hardening.

## RC hardening

- [x] Run the full deterministic gate sequence.
- [x] Seal upgrade and rollback rehearsal evidence.
- [x] Seal customer-equivalent smoke evidence.
- [x] Generate the signed package archive.
- [x] Establish the RC release record.
- [x] Publish the final GA tag as the immutable release anchor; no persistent `v8.0.0-rc.1` tag is retained in this repository.

## RC observation

- [x] P0 / P1 review.
- [x] Customer smoke confirmation.
- [x] Upgrade / rollback confirmation.
- [x] Package verification.
- [x] Security advisory review.
- [x] Accepted exclusions review.
- [x] RC observation conclusion.

## GA closeout

- [x] GA readiness review = APPROVED.
- [x] GA sign-off = SEALED.
- [x] Release record = FINAL / RELEASED.
- [x] Signed package archive = SEALED.
- [x] Workspace = CLEAN.
- [x] Create and push `v8.0.0`.
- [x] Verify peeled tag resolution.
- [x] Preserve RC tag immutability.
