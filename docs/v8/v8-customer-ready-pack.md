# AgentHub V8 Customer-Ready Pack

## Purpose

Minimum customer-facing package for V8 once it reaches GA.

## Package contents

| Item | Status | Notes |
|---|---|---|
| Release note | ready | Summarizes the GA path, scope, and support posture. |
| Release record | ready | Contains phase records, evidence, and signed status. |
| Sprint 0 results | ready | Documents the historical keep / defer result set. |
| Sprint 1 results | ready | Documents the runtime spine freeze. |
| Release manifest | ready | Lists discovery, POC, and closeout evidence. |
| GA closeout plan | ready | Defines the final sign-off chain. |
| Upgrade guide | ready | Describes V7→V8 migration and rollback. |
| Ops runbook | ready | Covers startup, health checks, support, and recovery. |
| Security guide | ready | Covers auth, permissions, audit, and secrets. |
| Onboarding kit | ready | Covers first-run validation and operator expectations. |
| Customer-ready artifact chain | ready | Provides a sealed evidence chain. |
| Partner onboarding evidence | ready | Documents trust and billing evidence. |
| Federation runtime hardening | ready | Documents cross-domain hardening. |
| Signed package archive | ready | Generated from the release tag and archive job. |
| Support bundle | ready | Generated diagnostics and logs. |
| Upgrade / rollback rehearsal | ready | Captures the migration rehearsal result. |

## Customer delivery path

| Step | Input | Output |
|---|---|---|
| 1 | Signed release record | Final approver list and sealed status. |
| 2 | Signed Sprint 0 / Sprint 1 evidence | Sealed runtime and migration bundle. |
| 3 | Partner and support evidence | Customer-facing onboarding and trust materials. |
| 4 | Upgrade / rollback rehearsal | GA-ready recovery proof. |
| 5 | Closeout plan | Final release package and archive job inputs. |
| 6 | Signed package archive | Published archive, checksum, and provenance. |
| 7 | GA tag | Immutable `v8.0.0` anchor for the archive. |
| 8 | Signed tag announcement | Customer-ready archive and GA announcement. |

## GA exit criteria

1. UI surfaces exist for discovery, control, docs, and support.
2. Feature flags are visible and controllable.
3. Validation commands pass.
4. Historical follow-up references stay in the source docs, while the pack itself links only live surfaces.
5. The sealed documentation bundle is linked and visible.
6. A release record is present, linked, and ready for sign-off.
7. Customer onboarding, partner onboarding, and upgrade rehearsal are documented.
8. The delivery path from record to signed archive is explicit and repeatable.
9. The archive and tag are visible as customer-facing references.
10. The record is signed and sealed for GA reference.

## Related docs

- [`docs/v8/v8-release-note.md`](./v8-release-note.md)
- [`docs/v8/v8-release-record.md`](./v8-release-record.md)
- [`docs/v8/v8-ga-closeout-plan.md`](./v8-ga-closeout-plan.md)
