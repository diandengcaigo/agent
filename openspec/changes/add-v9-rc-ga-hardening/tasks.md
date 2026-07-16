# Tasks: V9 RC / GA hardening

## Release gate hardening

- [ ] Bind WP7 to the V9 implementation ledger.
- [ ] Confirm the RC / GA hardening route, release record, and archive docs as
  the canonical closeout surfaces.
- [ ] Freeze WP1-WP6 scope from the release-control lane.
- [ ] Freeze scope to deterministic release gates, evidence sealing, and tag
  governance only.
- [ ] Document the ABI gate order and release validation sequence.
- [ ] Document the release record, archive, and tag lineage model.
- [ ] Document upgrade, rollback, smoke, and security evidence boundaries.
- [ ] Add or update focused release-gate coverage if gaps remain.
- [ ] Add `pnpm gate:v8:rc` as the deterministic release-gate entrypoint if the
  existing command surface needs a V9 alias.
- [ ] Confirm new features are forbidden during RC / GA hardening.

## RC hardening

- [ ] Run the full deterministic gate sequence.
- [ ] Seal upgrade and rollback rehearsal evidence.
- [ ] Seal customer-equivalent smoke evidence.
- [ ] Generate the signed package archive.
- [ ] Establish the RC release record.
- [ ] Publish the final GA tag as the immutable release anchor.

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
- [ ] Release record = FINAL / RELEASED.
- [ ] Signed package archive = SEALED.
- [ ] Workspace = CLEAN.
- [ ] Create and push the immutable V9 GA tag.
- [ ] Verify peeled tag resolution.
- [ ] Preserve RC tag immutability.
