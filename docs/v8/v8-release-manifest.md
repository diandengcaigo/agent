# AgentHub V8 Release Manifest

## Purpose

Single source of truth for what counts as the V8 discovery and release surface.

## Capability matrix

| Capability | Stage | Evidence | Notes |
|---|---|---|---|
| Product Vision | discovery | `docs/v8/v8-product-vision-draft.md` | Frames the problem space. |
| Evidence Gate | discovery | `docs/v8/v8-evidence-gate.md` | Defines the minimum gate before POC. |
| POC Backlog | discovery | `docs/v8/v8-poc-backlog.md` | Lists keep / kill candidates. |
| POC Sprint 0 Plan | discovery | `docs/v8/v8-poc-sprint-0-plan.md` | Six keep / kill experiments and exit rules. |
| POC Sprint 1 Plan | discovery | `docs/v8/v8-poc-sprint-1-plan.md` | Runtime spine integration and freeze criteria. |
| Workforce Catalog | POC | `docs/v8/v8-poc-backlog.md` | Agent ownership, skills, and trust. |
| Goal-to-Portfolio | POC | `docs/v8/v8-poc-backlog.md` | Orchestration and task graph. |
| Self-Improvement | POC | `docs/v8/v8-poc-backlog.md` | Approval and rollback. |
| Memory | POC | `docs/v8/v8-poc-backlog.md` | Versioning and lineage. |
| Digital Twin | POC | `docs/v8/v8-poc-backlog.md` | Simulation and capacity planning. |
| Compliance Pack | POC | `docs/v8/v8-poc-backlog.md` | Evidence packaging. |
| Signed Package Archive | GA closeout | `docs/v8/v8-signed-package-archive.md` | The final GA sealed archive and provenance. |
| GA Tag | GA closeout | `docs/v8/v8-ga-tag.md` | The immutable `v8.0.0` release tag. |
| Final Release Summary | GA closeout | `docs/v8/v8-final-release-summary.md` | The signed final summary and customer-facing reference. |
| GA Closeout Plan | GA closeout | `docs/v8/v8-ga-closeout-plan.md` | Final sign-off chain and customer delivery path. |
| Release Record | GA closeout | `docs/v8/v8-release-record.md` | Signed release status and state machine. |

## Release rules

1. A capability does not count as released unless route, docs, evidence, and rollback exist.
2. Discovery docs can be visible, but they remain off by default.
3. POC work must produce a keep / kill decision.
4. GA only begins after customer evidence and support data are queryable.

## Closeout tracking

The V8 discovery posture is tracked in [`docs/v8/v8-evidence-gate.md`](./v8-evidence-gate.md).
The POC backlog is tracked in [`docs/v8/v8-poc-backlog.md`](./v8-poc-backlog.md).
