# AgentHub V8 POC Sprint 0 Results

## Purpose

Preserve the historical keep / kill / defer outcomes for the highest-risk V8 hypotheses.

## Execution summary

| POC | Decision | Evidence | Reason |
|---|---|---|---|
| POC-1 Workforce catalog | keep | `docs/v8/v8-poc-backlog.md`, `src/app/v8/poc/sprint-0/page.tsx` | Catalog, ownership, skills, and trust can stay as a core customer-facing surface. |
| POC-2 Goal-to-portfolio orchestration | keep | `docs/v8/v8-poc-backlog.md`, `src/app/v8/poc/sprint-0/page.tsx` | Goal → Program → Project → Task Graph is the primary execution spine. |
| POC-3 Controlled self-improvement | defer | `docs/v8/v8-poc-backlog.md`, `docs/v8/v8-evidence-gate.md` | This was the historical defer decision; the capability is now represented by the live project workspace and recovery surfaces. |
| POC-4 Organizational memory | keep | `docs/v8/v8-poc-backlog.md`, `docs/v8/v8-release-manifest.md` | Versioning, lineage, retention, and deletion are reusable platform primitives. |
| POC-5 Enterprise digital twin | defer | `docs/v8/v8-poc-backlog.md`, `docs/v8/v8-evidence-gate.md` | This was the historical defer decision; the capability is now represented by the live routing, policy, billing, and settlement surfaces. |
| POC-6 Continuous compliance packaging | keep | `docs/v8/v8-poc-backlog.md`, `docs/v8/v8-customer-ready-pack.md` | Evidence packaging is directly reusable in customer delivery and closeout. |

## Outcome

- Keep: 4
- Defer: 2
- Kill: 0

## Sprint 0 closeout

Sprint 0 passes the entry rule for Sprint 1 because four of six POCs were kept and the remaining two were explicitly deferred at the time.
Those historical defer decisions no longer describe the current runtime state, because the related capabilities now appear as live surfaces.

## Follow-up

- Link the keep decisions into the Sprint 1 runtime spine.
- Keep the historical defer record in the archive, but point current readers to the live surfaces and validation commands.
- Write the outcomes into the release manifest and release record.
