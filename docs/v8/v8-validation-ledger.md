# AgentHub V8 Validation Ledger

## Purpose

This ledger captures the baseline validation that must hold before any V8
functionality is allowed to advance beyond activation.

## Baseline validation

| Check | Result | Evidence |
|---|---|---|
| Typecheck | PASS | `pnpm typecheck` |
| Lint | PASS | `pnpm lint` |
| Tests | PASS | `pnpm test` |
| Build | PASS | `pnpm build` |
| Playwright | PASS | `pnpm exec playwright test --reporter=line` |
| Production audit | PASS | `pnpm audit --prod --registry=https://registry.npmjs.org/` |
| Diff check | PASS | `git diff --check` |
| Workspace | CLEAN | `git status --short` |

## Acceptance baseline

| Metric | Value | Notes |
|---|---|---|
| Test files | 148 | No unexplained reduction from the V7.0.2 baseline. |
| Tests passed | 770 | Baseline retained. |
| Skipped tests | 6 | Legacy queue E2E exclusions remain accepted. |
| Playwright passed | 30 | Existing accepted exclusions remain intact. |
| Production vulnerabilities | 0 | No known runtime production vulnerabilities. |

## Validation rules

- Baseline validation must stay at least as strong as the V7.0.2 gate.
- The 6 legacy queue skips remain excluded unless a separate maintenance task reopens them.
- Dev-only and build-tooling advisories may be tracked, but they do not block V8 activation when production audit is clean.
- Any regression in typecheck, lint, tests, build, or Playwright is a stop sign before WP1.

## WP5 First POC validation

| Check | Result | Evidence |
|---|---|---|
| Simulation Mode | READ-ONLY | `/v8/simulation` reads from project workspace snapshots only. |
| Organization Isolation | PASS | Snapshot capture and result lookup are organization-scoped. |
| Deterministic Execution | PASS | `src/server/v8/simulation/simulation-service.test.ts` |
| Baseline Comparison | PASS | `/v8/simulation` result comparison panel |
| Targeted Unit Test | PASS | `pnpm exec vitest run src/server/v8/simulation/simulation-service.test.ts` |
| Targeted E2E | PASS | `pnpm exec playwright test e2e/v8-simulation.spec.ts --reporter=line` |
| Typecheck / Lint / Build | PASS | `pnpm typecheck`, `pnpm lint`, `pnpm build` |
| ABI Recovery | CONTROLLED | `pnpm rebuild better-sqlite3`, `pnpm electron:rebuild` |

## WP6 First POC validation

| Check | Result | Evidence |
|---|---|---|
| OpenSpec Binding | PASS | `openspec/changes/add-continuous-compliance/` |
| Fixed Policy Pack | PASS | `release-readiness` policy pack in `src/server/v8/compliance/compliance-service.ts` |
| Deterministic Run | PASS | `src/server/v8/compliance/compliance-service.test.ts` |
| Policy Evaluation | PASS | `P0 / P1`, tests, security, upgrade, rollback, smoke, sign-off, workspace checks |
| Evidence Package | PASS | `GET /api/v8/compliance/runs/[id]/package` |
| Replay Determinism | PASS | `POST /api/v8/compliance/runs/[id]/replay` |
| Organization Isolation | PASS | org-scoped run lookup and API tests |
| Authorization | PASS | viewer role blocked on write routes |
| Feature Flags | PASS | `src/config/v8-features.ts` + Playwright env |
| Read-only Guarantee | PASS | preview/replay only reads evidence and writes run records |
| Unit / Integration Tests | PASS | `pnpm exec vitest run src/config/v8-features.test.ts src/server/v8/compliance/compliance-service.test.ts src/app/api/v8/compliance/compliance-routes.test.ts` |
| Targeted E2E | PASS | `pnpm exec playwright test e2e/v8-compliance.spec.ts --reporter=line` |
| Typecheck / Lint / Build | PASS | `pnpm typecheck`, `pnpm lint`, `pnpm build` |
| Diff Check | PASS | `git diff --check` |
| Workspace | CLEAN | final commit boundary |

## WP7 First POC validation

| Check | Result | Evidence |
|---|---|---|
| Unified Workspace Route | PASS | `/v8/workspace` |
| Project / Goal / Task / Dependency Context | PASS | `src/app/v8/workspace/page.tsx` |
| Human / Agent Assignment | PASS | `src/server/v8/workspace/workspace-service.ts` |
| Approvals Integration | PASS | `src/app/api/v8/workspace/route.ts` |
| Artifact Integration | PASS | `src/app/v8/workspace/page.tsx` |
| Recovery Integration | PASS | `src/server/v8/workspace/workspace-service.ts` |
| Unified Timeline | PASS | `src/server/v8/workspace/workspace-service.ts` |
| Organization Isolation | PASS | route context resolution + org-scoped workspace lookup |
| Authorization | PASS | controlled route gate and role-aware review visibility |
| Feature Flags | PASS | `src/config/v8-features.ts` + Playwright env |
| No Parallel Runtime | PASS | read-only composition over existing services |
| Unit / API Tests | PASS | `pnpm exec vitest run src/config/v8-features.test.ts src/server/v8/workspace/workspace-service.test.ts src/app/api/v8/workspace/route.test.ts` |
| Targeted E2E | PASS | `pnpm exec playwright test e2e/v8-workspace.spec.ts --reporter=line` |
| Typecheck / Lint / Build | PASS | `pnpm typecheck`, `pnpm lint`, `pnpm build` |
| Diff Check | PASS | `git diff --check` |
| Workspace | CLEAN | final commit boundary |

## WP8 First POC validation

| Check | Result | Evidence |
|---|---|---|
| OpenSpec Binding | PASS | `openspec/changes/add-skill-evolution/` |
| Default-off Route Gate | PASS | `/v8/skills` renders a locked gate when `v8.skills.enabled` is off. |
| Registry Surface | PASS | Live skill registry cards and management actions are rendered when the flag is on. |
| Management-console Dependency | PASS | The skills surface reuses the existing management editor and registry operations. |
| Feature Flags | PASS | `src/config/v8-features.ts` + `playwright.config.ts` |
| Unit Tests | PASS | `pnpm exec vitest run src/config/v8-features.test.ts src/app/v8/skills/page.test.tsx` |
| Targeted E2E | PASS | `pnpm exec playwright test e2e/v8-skills.spec.ts --reporter=line` |
| Typecheck / Lint / Build | PASS | `pnpm typecheck`, `pnpm lint`, `pnpm build` |
| Diff Check | PASS | `git diff --check` |
| Workspace | CLEAN | final commit boundary |

## WP9 First POC validation

| Check | Result | Evidence |
|---|---|---|
| OpenSpec Binding | PASS | `openspec/changes/add-industry-packs/` |
| Built-in Pack Catalog | PASS | `/v8/industry-packs` and `/v8/industry-packs/[slug]` |
| Manifest and Checksum | PASS | `src/server/v8/industry-packs/industry-pack-service.ts` |
| Compatibility and Permission Review | PASS | `validateIndustryPackInstallation()` |
| Install / Activate / Deactivate / Uninstall | PASS | `src/app/api/v8/industry-packs/[slug]/*/route.ts` |
| Lineage and Provenance | PASS | installation record hashes, evidence refs, and component refs |
| Org / Auth Boundaries | PASS | org-scoped installation lookup and role-gated mutation routes |
| Project Template Dependency | PASS | `/projects/new?template=software-delivery-pack` |
| Approval Profile Dependency | PASS | built-in pack manifest components |
| Feature Flag Gate | PASS | `src/app/v8/industry-packs/page.test.tsx` |
| Unit / API / E2E Tests | PASS | `pnpm exec vitest run src/config/v8-features.test.ts src/app/v8/industry-packs/page.test.tsx src/server/v8/industry-packs/industry-pack-service.test.ts src/app/api/v8/industry-packs/industry-packs-routes.test.ts`, `pnpm exec playwright test e2e/v8-industry-packs.spec.ts --config=playwright.v8.config.ts --reporter=line` |
| Typecheck / Lint / Build | PASS | `pnpm typecheck`, `pnpm lint`, `pnpm build` |
| Diff Check | PASS | `git diff --check` |
| Workspace | CLEAN | final commit boundary |

## WP10 First POC validation

| Check | Result | Evidence |
|---|---|---|
| OpenSpec Binding | PASS | `openspec/changes/add-commercialization/` |
| Canonical Route | PASS | `/v8/commercialization` |
| Default-off Gate | PASS | locked route state when `v8.commercialization.enabled` is off |
| Org / Project Scope | PASS | scoped view resolves org and project inputs before loading the runtime surface |
| Writable Commercial Operations | PASS | settlement and budget create / update actions in `src/app/v8/v8-write-panels.tsx` |
| Runtime APIs | PASS | `/api/v8/commercialization`, `/api/v8/commercialization/settlements`, `/api/v8/commercialization/budgets` |
| Evidence / Lineage | PASS | settlement and budget audit events plus lineage panel on `/v8/commercialization` |
| Org Isolation | PASS | scoped requests use `x-org-id` / `x-project-id` and project-scoped data reads |
| Authorization | PASS | commercialization writes stay behind the feature gate and scoped role context |
| Feature Flags | PASS | `src/config/v8-features.ts` + Playwright env |
| Unit / API / E2E Tests | PASS | `pnpm exec vitest run src/config/v8-features.test.ts src/app/v8/commercialization/page.test.tsx src/app/api/v8/commercialization/commercialization-routes.test.ts`, `pnpm exec playwright test e2e/v8-commercialization.spec.ts --config=playwright.v8.config.ts --reporter=line` |
| Typecheck / Lint / Build | PASS | `pnpm typecheck`, `pnpm lint`, `pnpm build` |
| Diff Check | PASS | `git diff --check` |
| Workspace | CLEAN | final commit boundary |

## WP10 merged-baseline validation

| Check | Result | Evidence |
|---|---|---|
| Merge Commit | PASS | `8cdad8b9` |
| Typecheck / Lint | PASS | `pnpm typecheck`, `pnpm lint` |
| Unit / API / E2E Tests | PASS | `pnpm exec vitest run src/config/v8-features.test.ts src/app/v8/commercialization/page.test.tsx src/app/api/v8/commercialization/commercialization-routes.test.ts`, `pnpm exec playwright test e2e/v8-commercialization.spec.ts --config=playwright.v8.config.ts --reporter=line` |
| Build | PASS | `pnpm build` |
| Diff Check | PASS | `git diff --check` |
| Workspace | CLEAN | final commit boundary |

## WP11 First POC validation

| Check | Result | Evidence |
|---|---|---|
| OpenSpec Binding | PASS | `openspec/changes/add-federation-partner-onboarding/` |
| Canonical Route | PASS | `/v8/federation` and `/v8/federation/partners/[id]` |
| Default-off Gate | PASS | locked route state when `v8.federation.enabled` is off |
| Partner Onboarding | PASS | controlled partner create, evidence, boundary, and credential flow |
| Trust Review | PASS | deterministic review and revocation-aware trust summary |
| Evidence Package | PASS | `/api/v8/federation/partners/[id]/evidence-package` |
| Org Isolation | PASS | org-scoped partner lookup and write scopes |
| Authorization | PASS | mutable routes reject viewer access and preserve controlled writes |
| Feature Flags | PASS | `src/config/v8-features.ts` + Playwright env |
| Unit / API / E2E Tests | PASS | `pnpm exec vitest run src/config/v8-features.test.ts src/app/v8/federation/page.test.tsx src/app/api/v8/federation/federation-routes.test.ts`, `pnpm exec playwright test e2e/v8-federation-partner-onboarding.spec.ts --config=playwright.v8.config.ts --reporter=line` |
| Typecheck / Lint / Build | PASS | `pnpm typecheck`, `pnpm lint`, `pnpm build` |
| Diff Check | PASS | `git diff --check` |
| Workspace | CLEAN | final commit boundary |

## WP12 deterministic RC gate validation

| Check | Result | Evidence |
|---|---|---|
| Validated Candidate Commit | PASS | `1a8cbd6d` |
| Deterministic ABI Gate | PASS | `pnpm gate:v8:rc` |
| Node ABI Prepare | PASS | `pnpm sqlite:ensure:node` |
| Typecheck | PASS | `pnpm typecheck` |
| Lint | PASS | `pnpm lint` |
| Unit / Integration | PASS | `pnpm exec vitest run --maxWorkers=1` |
| Electron ABI Prepare | PASS | `pnpm electron:rebuild` |
| Build | PASS | `pnpm build` |
| V8 Playwright | PASS | per-spec invocations for commercialization, federation partner onboarding, federation runtime, and industry packs |
| Production Audit | PASS | `pnpm audit --prod --registry=https://registry.npmjs.org/` |
| Diff Check | PASS | `git diff --check` |
| Workspace | CLEAN | `git status --short` |

## WP12 release hardening validation

| Check | Result | Evidence |
|---|---|---|
| Validated Commit | PASS | `11958460` |
| Full Local Release Gate | PASS | `pnpm sqlite:ensure:node`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm electron:rebuild`, `pnpm build`, `pnpm exec playwright test --config=playwright.v8.config.ts --reporter=line`, `pnpm audit --prod --registry=https://registry.npmjs.org/`, `git diff --check`, `git status --short` |
| Test Totals | PASS | `161 passed / 6 skipped / 802 total` |
| V8 Playwright Totals | PASS | `22 passed` |
| Upgrade / Rollback Rehearsal | PASS | `.tmp/wp12-rehearsal.ts` against `.agenthub-data/agenthub.1783791041436.backup.db` |
| Customer Smoke | PASS | `e2e/v8-release-smoke.spec.ts` |
| Package Verification | PASS | `pnpm electron:build` |
| Archive Checksum | PASS | `release/AgentHub Setup 4.0.0.exe` SHA256 `8A61CE14ECAB6958D4DA6F12B1E6A866068364A89D14615D2CEA9034F0FC598C` |
| Archive Metadata | PASS | `release/latest.yml` SHA256 `21973B1344DDF087B3E8229E9A0339BBC49A21FC9A9639C994F09717543DA50E` |
| Customer Smoke Totals | PASS | `18 passed` |
| Upgrade / Rollback Data Integrity | PASS | seeded rows preserved after bootstrap upgrade; rollback restored the pre-upgrade snapshot |
| Smoke Route Coverage | PASS | `/v8`, `/v8/capabilities`, `/v8/docs`, `/v8/poc`, `/v8/poc/sprint-0`, `/v8/poc/sprint-1`, `/v8/portfolio`, `/v8/improvements`, `/v8/memory`, `/v8/digital-twin`, `/v8/simulation`, `/v8/compliance`, `/v8/workspace`, `/v8/skills`, `/v8/industry-packs`, `/v8/commercialization`, `/v8/self-improvement`, `/v8/federation` |

## WP12 final release closure

| Check | Result | Evidence |
|---|---|---|
| Release Status | FINAL / RELEASED | final release record and published GA tag |
| V8 GA Tag | PASS | `v8.0.0` |
| GA Tag Commit | PASS | `7b69704251ee298380db2f3a1cf909adb45df97f` |
| Post-tag Addendum | PASS | `fd62cbb0` |
| RC / GA Hardening | COMPLETE | `docs/v8/v8-ga-closeout-plan.md`, `docs/v8/v8-release-record.md` |
| WP12 | COMPLETE | `docs/v8/v8-implementation-ledger.md` |
| Next Phase | V8 Post-GA Maintenance | post-GA release record and archive governance |

## Gate order

1. Baseline validation
2. POC validation
3. Alpha validation
4. Beta validation
5. RC validation
6. GA closeout validation

## Related docs

- [`docs/v8/v8-activation-record.md`](./v8-activation-record.md)
- [`docs/v8/v8-implementation-ledger.md`](./v8-implementation-ledger.md)
- [`docs/v8/v8-risk-register.md`](./v8-risk-register.md)
- [`docs/v8/v8-master-execution-plan.md`](./v8-master-execution-plan.md)
