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
- [ ] Seal upgrade and rollback rehearsal evidence.
- [ ] Seal customer-equivalent smoke evidence.
- [ ] Generate the signed package archive.
- [ ] Establish the RC release record.
- [ ] Create `v8.0.0-rc.1`.

## RC observation

- [ ] P0 / P1 review.
- [ ] Customer smoke confirmation.
- [ ] Upgrade / rollback confirmation.
- [ ] Package verification.
- [ ] Security advisory review.
- [ ] Accepted exclusions review.
- [ ] RC observation conclusion.

## GA closeout

- [ ] GA readiness review = APPROVED.
- [ ] GA sign-off = SEALED.
- [ ] Release record = FINAL.
- [ ] Signed package archive = SEALED.
- [ ] Workspace = CLEAN.
- [ ] Create and push `v8.0.0`.
- [ ] Verify peeled tag resolution.
- [ ] Preserve RC tag immutability.
