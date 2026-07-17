# AgentHub V9 Activation Record

## Activation status

| Field | Value |
|---|---|
| V9 Status | V9 ACTIVATION COMPLETE |
| RFC Formal Review | PASS |
| Scope Freeze Review | APPROVED |
| Activation Decision Review | APPROVED |
| V9 Scope | FROZEN |
| V9 RFC | FORMALLY REVIEWED |
| V9 Master Plan | APPROVED |
| V9 Activation | COMPLETE |
| V9 OpenSpec Intake | COMPLETE |
| WP1 Scope Intake | COMPLETE |
| WP1 OpenSpec | CLOSED |
| V9 Implementation | ACTIVATED — WP5 READINESS APPROVED |
| V9 Release Target | COMMITTED |
| V8 Backport Boundary | LOCKED |
| Workspace | CLEAN |
| Current Phase | GA Closeout / Post-tag Release COMPLETE |

## Activation baseline

| Field | Value |
|---|---|
| V8 GA Tag | `v8.0.0` |
| V8 GA Commit | `7b69704251ee298380db2f3a1cf909adb45df97f` |
| V8 Final Record Commit | `601f9cd5` |
| Post-tag Addendum | `fd62cbb0` |
| V9 Activation Decision Source Commit | `106dc71b68c3c8b28abe328f6cf25de46794f97b` |

## V8 maintenance boundary

- Security fixes only.
- P0 / P1 fixes only.
- Data-integrity fixes only.
- No V9 feature backports into `maintenance/v7.0.x` or V8 maintenance lanes.

## V9 activation posture

| Field | Value |
|---|---|
| V9 Branch | CREATED AND PUSHED |
| V9 Implementation | ACTIVATED — WP3 READY |
| V9 OpenSpec Intake | COMPLETE |
| WP1 Scope Intake | COMPLETE |
| V9 Scope Freeze | FROZEN |

## V9 planning notes

- V9 master plan is approved.
- V9 RFC is formally reviewed.
- RFC formal review closeout is complete.
- Scope freeze review is approved.
- The V9 scope is frozen and the activation decision review is approved.
- The V9 activation is complete and WP0 is closed.
- V9 OpenSpec classification now extends through WP3 intake, validation, and
  implementation readiness.
- `develop/v9` has been created from the approved baseline commit and pushed to `origin`.
- The working V9 direction is centered on a federated agent business network rather than a broad autonomous platform umbrella.
- The activation record follows the RFC-aligned master plan, but it does not authorize V9 implementation.
- WP1 scope intake, OpenSpec validation, implementation, and closeout are complete.
- The federated partner / capability directory change has been merged into `develop/v9` and closed.
- WP2 scope intake, OpenSpec validation, implementation, validation,
  closeout, and merge are complete.
- WP3 scope intake, OpenSpec validation, and implementation readiness are
  complete, but WP3 implementation is not started yet.
- WP4 validation, closeout, and merge are complete.
- WP5 validation, closeout, and merge are complete.
- WP5 scope intake is complete, WP5 OpenSpec is created and validated, and
  readiness is approved.
- The WP5 feature branch completed the first slice, first POC, and beta
  follow-up on the authorized branch.
- WP6 scope intake and scope freeze are complete, WP6 OpenSpec validation
  passes, implementation readiness is approved, the feature branch has been
  created, and WP6 first slice implementation has advanced through the first
  POC with lifecycle detail paths and exception coverage.
- WP6 beta follow-up adds validation history / trend projection, expanded
  exception states, and controlled UI / API failure-state coverage without
  expanding beyond the authorized validation lane.
- WP6 final validation confirms the evidence lineage and exception matrix
  remain deterministic, and closeout is now the next permitted step before
  merge coordination.
- WP6 closeout has completed, the feature branch has been merged into
  `develop/v9`, and WP7 scope intake, reuse audit, release gate freeze,
  OpenSpec validation, and implementation readiness are now complete while
  feature branching remains unauthorized.
- WP7 hardening implementation is now in progress on the authorized feature
  branch, and the first slice is limited to deterministic gate orchestration,
  ABI sequencing, release smoke, production audit, and evidence capture.
- WP7 first POC and beta follow-up are complete, hardening validation passes,
  final validation passes, and closeout is complete while merge preparation
  is now complete.
- WP7 merge is complete and the RC readiness review is approved.
- RC release preparation is complete, the release package has been built,
  clean install / upgrade / rollback evidence has been captured, the RC
  release record is complete, and the immutable tag has been published.
- RC tag creation is complete, RC Observation is complete, GA readiness
  review is approved, GA sign-off is approved, and the immutable GA tag
  `v9.0.0` has been published and peeled.
- The GA release record and post-tag closeout are complete, and the V9 release
  target is now committed.

## Notes

- This record only establishes the V9 entry boundary after V8 GA.
- This record tracks governance state only and does not authorize WP0 execution.
