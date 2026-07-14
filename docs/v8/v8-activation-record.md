# AgentHub V8 Activation Record

## Activation metadata

| Field | Value |
|---|---|
| Activation Date | 2026-07-12 |
| Activation Base Commit | `22b12a18` |
| V8 Plan Commit | `c9646cc1` |
| develop/v8 Branch | `develop/v8` |
| V7 Maintenance Boundary | `maintenance/v7.0.x` |
| Workspace | `CLEAN` |
| Activation Conclusion | `PASS` |

## Baseline summary

- V7.0.2 GA is released and sealed.
- The `v7.0.2` tag remains immutable.
- The post-tag release record addendum `69f75999` is preserved as reference evidence only.
- The V8 master execution plan is committed and linked from the V8 docs hub.
- Electron dependency changes are isolated in a separate commit.
- The working tree is clean at activation time.

## V8 OpenSpec mapping

| Change ID | Work package | Status | Evidence path |
|---|---|---|---|
| `add-agent-create-wizard` | WP1 | ACTIVATED | `openspec/changes/add-agent-create-wizard/` |
| `add-diagram-artifacts` | WP2 | ACTIVATED | `openspec/changes/add-diagram-artifacts/` |
| `add-openai-compatible-custom-provider` | WP3 | ACTIVATED | `openspec/changes/add-openai-compatible-custom-provider/` |
| `add-organizational-memory-fabric` | WP4 | COMPLETE | `openspec/changes/add-organizational-memory-fabric/` |
| `add-enterprise-digital-twin` | WP5 | ACTIVATED | `openspec/changes/add-enterprise-digital-twin/` |
| `add-continuous-compliance` | WP6 | ACTIVATED | `openspec/changes/add-continuous-compliance/` |
| `add-human-agent-workspace` | WP7 | ACTIVATED | `openspec/changes/add-human-agent-workspace/` |
| `add-task-contract-artifact-handoff` | WP2 / WP3 | ACTIVATED | `openspec/changes/add-task-contract-artifact-handoff/` |
| `enhance-ppt-design-dsl` | WP7 | ACTIVATED | `openspec/changes/enhance-ppt-design-dsl/` |
| `ui-refresh-react-bits` | WP7 | ACTIVATED | `openspec/changes/ui-refresh-react-bits/` |
| `add-federation-partner-onboarding` | WP11 | COMPLETE | `openspec/changes/add-federation-partner-onboarding/` |
| `add-v8-rc-ga-hardening` | WP12 | PROVISIONAL | `openspec/changes/add-v8-rc-ga-hardening/` |

## Baseline gates

| Gate | Result | Evidence |
|---|---|---|
| Typecheck | PASS | `pnpm typecheck` |
| Lint | PASS | `pnpm lint` |
| Tests | PASS | `pnpm test` |
| Build | PASS | `pnpm build` |
| Playwright | PASS | `pnpm exec playwright test --reporter=line` |
| Production audit | PASS | `pnpm audit --prod --registry=https://registry.npmjs.org/` |
| Diff check | PASS | `git diff --check` |
| Workspace | CLEAN | `git status --short` |

## Boundary rules

- `maintenance/v7.0.x` only accepts production maintenance, P0/P1, and integrity fixes.
- `develop/v8` is the only branch that may absorb V8 POC, Alpha, Beta, RC, and GA work.
- V8 work must not be backported into V7 without explicit review.
- V7 maintenance work may enter V8 only when it is compatible, reviewed, and not a maintenance-only emergency fix.

## Conclusion

V8 activation is approved. The working baseline is ready for implementation on `develop/v8`.

## WP7 scope intake note

- `add-human-agent-workspace` is the primary WP7 OpenSpec change.
- Target stage: `Alpha`.
- Source: inferred from the V8 execution sequence, so this remains provisional until Alpha planning is frozen.

## WP8 scope intake note

- `add-skill-evolution` is the primary WP8 OpenSpec change.
- Target stage: `Alpha`.
- Source: inferred from the V8 execution sequence, so this remains provisional until Alpha planning is frozen.
- Recommended branch: `feature/v8-wp8-skills`.
- Objective: skill CRUD, import / export, and usage tracking are first-class.
- POC core loop: open the skill surface, inspect the registry, edit or import a skill, verify usage metadata, and reuse the existing prompt renderer.
- Preferred reuse: `/v8/skills`, `/api/agent-skills`, `skill-service`, management console, builtin skill registry.
- Dependencies: existing agent registry, auth / RBAC, import / export services, usage counters, prompt rendering.
- Explicitly out of scope: new skill runtime, marketplace, cross-org sharing, mobile parity, V9 backport.
- V7 backport: `FORBIDDEN`.

## WP9 scope intake note

- `add-industry-packs` is the primary WP9 OpenSpec change.
- Recommended branch: `feature/v8-wp9-industry-packs`.
- Objective source: derived during WP9 scope intake, so this remains provisional until the scope is confirmed.
- Status: `PROVISIONAL`.
- V7 backport: `FORBIDDEN`.
- Explicitly not yet confirmed: objective, target stage, and preferred reuse.

## WP10 scope intake note

- `add-commercialization` is the primary WP10 OpenSpec change.
- Recommended branch: `feature/v8-wp10-commercialization`.
- Objective: settlement, costs, and budgets are queryable from runtime.
- Target stage: `beta.2`.
- Source: inferred from the V8 execution sequence and the commercial readiness lane.
- Status: `PROVISIONAL`.
- POC core loop: open the commercialization surface, inspect settlement / cost / budget state, create or update commercial records with confirmation, and preserve evidence lineage.
- Preferred reuse: WP1 Workforce, WP2 Portfolio, WP6 Compliance, WP7 Workspace, WP8 Skills, WP9 Industry Pack Runtime, and the existing billing / settlement APIs.
- Dependencies: settlement records, billing costs, budgets, org / RBAC, workspace review, support evidence, compliance gates.
- Explicitly out of scope: new payment processor, invoicing engine, marketplace, solution-pack runtime, and V7 backport.
- V7 backport: `FORBIDDEN`.

## WP11 scope intake note

- `add-federation-partner-onboarding` is the primary WP11 OpenSpec change.
- Recommended branch: `feature/v8-wp11-federation`.
- Objective: trust, partner evidence, and runtime boundaries are sealed.
- Target stage: `Beta`.
- Source: inferred from the V8 execution sequence and remains provisional until beta planning is frozen.
- Status: `PROVISIONAL`.
- POC core loop: open the federation surface, inspect partner trust evidence, validate runtime boundaries, onboard a partner with human confirmation, record evidence lineage, and revoke or suspend the partner.
- Preferred reuse: WP6 Compliance, WP7 Workspace, WP9 Industry Pack Runtime, WP10 Commercialization, and existing identity / RBAC surfaces.
- Dependencies: organization and RBAC boundaries, compliance and evidence packaging, workspace review, commercial evidence, and runtime boundary checks.
- Explicitly out of scope: partner marketplace, automatic federation, cross-organization sharing, partner billing, new identity provider runtime, and V7 backport.
- V7 backport: `FORBIDDEN`.
- WP11 First POC: PASS
- WP11 Feature Commit: `cc3e1598`
- WP11 Route: `/v8/federation`

## WP12 scope intake note

- `add-v8-rc-ga-hardening` is the primary WP12 OpenSpec change.
- Recommended branch: `feature/v8-wp12-release-hardening`.
- Target stage: `RC / GA`.
- Source: inferred from the V8 execution sequence and the sealed closeout path, so this remains provisional until RC planning is frozen.
- Status: `PROVISIONAL`.
- Deterministic ABI gate: `PASS`.
- Current phase: `RC Observation & GA Readiness`.
- Full local release gate: `PASS`.
- Upgrade / rollback rehearsal: `PASS`.
- Customer smoke: `PASS`.
- RC observation: `PASS`.
- GA readiness review: `APPROVED`.
- GA sign-off: `READY TO SEAL`.
- WP1–WP11 Scope: `FROZEN`
- New Features: `FORBIDDEN`
- POC core loop: freeze the RC candidate, run the deterministic release gate, seal upgrade / rollback / smoke evidence, build the signed package archive, and create the immutable GA tag.
- Preferred reuse: `docs/v8/v8-ga-closeout-plan.md`, `docs/v8/v8-release-record.md`, `docs/v8/v8-signed-package-archive.md`, ABI guard scripts, and existing V8 validation suites.
- Dependencies: release record, customer-ready pack, signed archive, ABI gate order, compliance evidence, workspace, federation, commercialization.
- Explicitly out of scope: new V8 features, continued POC expansion, large architecture rewrites, destructive DB migrations, new industry or commercialization models, and V7 backport.
- V7 backport: `FORBIDDEN`.

## WP12 final state

- RC / GA hardening: `COMPLETE`
- WP12: `COMPLETE`
- V8 GA Tag: `v8.0.0`
- GA Tag Commit: `7b697042`
- Post-tag Addendum: `fd62cbb0`
- Tag Movement: `FORBIDDEN`
- Next Phase: `V8 Post-GA Maintenance`

## Related docs

- [`docs/v8/v8-master-execution-plan.md`](./v8-master-execution-plan.md)
- [`docs/v8/v8-implementation-ledger.md`](./v8-implementation-ledger.md)
- [`docs/v8/v8-validation-ledger.md`](./v8-validation-ledger.md)
- [`docs/v8/v8-risk-register.md`](./v8-risk-register.md)
