# AgentHub V8 Master Execution Plan

## Purpose

This document is the living execution plan for V8 after V7 stabilization has closed.
It turns the migrated V8 OpenSpec items into a concrete delivery sequence and keeps
the activation gate, POC, alpha, beta, RC, and GA boundaries explicit.

## Current baseline

| Area | State | Evidence |
|---|---|---|
| V7 maintenance line | complete | `docs/v7/v7-release-record.md`, `docs/v7/maintenance/v7.0.2-release-record.md` |
| V8 docs hub | live | `/v8` and `/v8/docs` |
| V8 discovery pack | ready | `docs/v8/v8-product-vision-draft.md`, `docs/v8/v8-evidence-gate.md`, `docs/v8/v8-poc-backlog.md` |
| V8 POC Sprint 0 | ready | `docs/v8/v8-poc-sprint-0-plan.md`, `docs/v8/v8-poc-sprint-0-results.md` |
| V8 POC Sprint 1 | ready | `docs/v8/v8-poc-sprint-1-plan.md`, `docs/v8/v8-poc-sprint-1-results.md` |
| V8 release reference | sealed | `docs/v8/v8-release-record.md`, `docs/v8/v8-ga-closeout-plan.md` |

## Activation rule

V8 only moves from planning into execution when the evidence gate is satisfied:

- at least two production-grade or production-equivalent onboarding environments,
- at least one successful federation partner end-to-end flow,
- 14 days without unresolved Sev-1 issues in the trial cohort,
- queryable usage, failure, cost, and support data,
- RFC, ADR, and threat model reviewed,
- V7 maintenance remains closed and isolated.

If any condition is missing, keep V8 in discovery and do not expand scope.

## Frozen scope for the first train

The first V8 train absorbs the six migrated OpenSpec items from the V7 classification ledger:

| OpenSpec change | Target lane | Why it belongs in V8 |
|---|---|---|
| `add-agent-create-wizard` | POC / Alpha frontend | New guided product surface, not maintenance hardening. |
| `add-diagram-artifacts` | POC / Alpha artifacts | New artifact type and renderer. |
| `add-openai-compatible-custom-provider` | POC / runtime adapters | New provider surface and integration boundary. |
| `add-task-contract-artifact-handoff` | POC / orchestration | Stronger task-to-artifact handoff contract. |
| `enhance-ppt-design-dsl` | Alpha / productization | Richer presentation DSL and export path. |
| `ui-refresh-react-bits` | Alpha / UX polish | Visual and interaction refresh of the working surface. |

These items stay on `develop/v8` and must not bleed into `maintenance/v7.0.x`.

## Execution sequence

1. Confirm the activation gate and freeze the V8 scope.
2. Run POC Sprint 0 and decide keep / kill / defer for the high-risk items.
3. Run POC Sprint 1 and freeze the runtime spine, migration shape, and evidence chain.
4. Move the kept items into alpha.1 and alpha.2 with feature flags and rollback paths.
5. Use beta.1 and beta.2 for design partner validation, compliance packaging, and commercial readiness.
6. Enter rc.1 only after the runtime spine, customer evidence, and support chain are sealed.
7. Seal GA only after RC evidence, upgrade / rollback validation, and release sign-off are complete.

## Work packages

| Work package | Scope | Exit condition |
|---|---|---|
| WP0 | Activation gate and release train setup | Gate approved and branch policy frozen. |
| WP1 | Agent workforce catalog | Directory, ownership, and discoverability are live. |
| WP2 | Goal-to-portfolio orchestration | Goal → Program → Project → Task graph is traceable. |
| WP3 | Controlled self-improvement | Approval, canary, and rollback loop are governed. |
| WP4 | Organizational memory | Versioning, lineage, retention, and deletion are auditable. |
| WP5 | Enterprise digital twin | Simulation, failure modes, and capacity planning are queryable. |
| WP6 | Continuous compliance | Policies, audit, and evidence packaging are reproducible. |
| WP7 | Human-agent workspace | Projects, tasks, approvals, artifacts, and recovery share one workspace. |
| WP8 | Skill evolution | Skill CRUD, import / export, and usage tracking are first-class. |
| WP9 | Industry packs | Trusted marketplace, certification, and sovereign data are linked. |
| WP10 | Commercialization | Settlement, costs, and budgets are queryable from runtime. |
| WP11 | Federation and partner onboarding | Trust, partner evidence, and runtime boundaries are sealed. |
| WP12 | RC / GA hardening | Release notes, archive, support bundle, and tag are sealed. |
| WP13 | Post-GA stabilization | Customer feedback feeds maintenance and V8.1 planning. |

## Proposed branch model

```text
develop/v8
├─ feature/v8-wp1-workforce
├─ feature/v8-wp2-portfolio
├─ feature/v8-wp3-self-improvement
├─ feature/v8-wp4-memory
├─ feature/v8-wp5-simulation
├─ feature/v8-wp6-compliance
├─ feature/v8-wp7-workspace
├─ feature/v8-wp8-skills
├─ feature/v8-wp9-industry-packs
├─ feature/v8-wp10-commercialization
└─ release/v8.0.0-{alpha.1|alpha.2|beta.1|beta.2|rc.1}
```

## Gate order

| Gate | Minimum evidence |
|---|---|
| Activation | Evidence gate, RFC / ADR review, branch isolation, owner assignment |
| POC Sprint 0 | keep / kill / defer ledger with clear rationale |
| POC Sprint 1 | runtime spine, identity, audit, trace, and rollback shape |
| Alpha | feature flags, test coverage, UI and API smoke, no hidden blockers |
| Beta | design partner feedback, compliance pack, and commercial workflows |
| RC | full regression, upgrade / rollback rehearsal, customer smoke |
| GA | signed release record, final archive, and immutable tag |

## Immediate next actions

1. Start the V8 activation gate review against the current evidence pack.
2. Reconcile any drift between the docs hub, release record, and live runtime pages.
3. Reopen the six migrated OpenSpec items under `develop/v8` and assign owners.
4. Execute POC Sprint 0 tasks in the order listed in `docs/v8/v8-poc-sprint-0-plan.md`.
5. Publish a short status update after each gate, not after each code save.

## Related docs

- [`docs/v8/v8-product-vision-draft.md`](./v8-product-vision-draft.md)
- [`docs/v8/v8-evidence-gate.md`](./v8-evidence-gate.md)
- [`docs/v8/v8-poc-backlog.md`](./v8-poc-backlog.md)
- [`docs/v8/v8-poc-sprint-0-plan.md`](./v8-poc-sprint-0-plan.md)
- [`docs/v8/v8-poc-sprint-1-plan.md`](./v8-poc-sprint-1-plan.md)
- [`docs/v8/v8-release-manifest.md`](./v8-release-manifest.md)
- [`docs/v8/v8-release-record.md`](./v8-release-record.md)
