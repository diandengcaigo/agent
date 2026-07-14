# Tasks: RC / GA hardening

## First POC

- [ ] Bind WP12 to the V8 implementation ledger.
- [ ] Confirm the RC / GA hardening route, release record, and archive docs as the canonical closeout surfaces.
- [ ] Freeze scope to deterministic release gates, evidence sealing, and tag governance only.
- [ ] Document the ABI gate order and release validation sequence.
- [ ] Document the release record, archive, and tag lineage model.
- [ ] Document upgrade, rollback, smoke, and security evidence boundaries.
- [ ] Add or update focused release-gate coverage if gaps remain.

## RC hardening

- [ ] Freeze V8 RC scope.
- [ ] Run the full deterministic gate sequence.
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
