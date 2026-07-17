# AgentHub V9 Validation Ledger

## Purpose

Tracks the validation baseline and subsequent V9 validation addenda that are
used to gate implementation planning and execution.

## Current status

| Field | Value |
|---|---|
| Validation Baseline | CONFIRMED |
| V9 Activation | COMPLETE |
| V9 Implementation | ACTIVATED — WP7 MERGE COMPLETE |
| develop/v9 | UPDATED AND PUSHED |
| ABI Risk | OPEN — CONTROLLED |
| WP2 First Slice | PASS |
| WP2 First POC | PASS |
| WP2 Beta Follow-up | PASS |
| WP2 Validation | PASS |
| WP2 Merge | COMPLETE |
| WP3 OpenSpec Validation | PASS |
| WP3 First Slice | PASS |
| WP3 First POC | PASS |
| WP3 Beta Follow-up | PASS |
| WP3 Validation | PASS |
| WP3 Closeout | COMPLETE |
| WP3 Merge | COMPLETE |
| WP4 Scope Intake | COMPLETE |
| WP4 OpenSpec Validation | PASS |
| WP4 Implementation Readiness | APPROVED |
| WP4 First Slice | PASS |
| WP4 First POC | PASS |
| WP4 Beta Follow-up | PASS |
| WP4 Validation | PASS |
| WP4 Closeout | COMPLETE |
| WP4 Merge | COMPLETE |
| WP5 Scope Intake | COMPLETE |
| WP5 Scope Freeze | COMPLETE |
| WP5 OpenSpec | CREATED |
| WP5 OpenSpec Validation | PASS |
| WP5 Implementation Readiness | APPROVED |
| WP5 Implementation | COMPLETE |
| WP5 First Slice | PASS |
| WP5 First POC | PASS |
| WP5 Beta Follow-up | PASS |
| WP5 Validation | PASS |
| WP5 Closeout | COMPLETE |
| WP5 Merge | COMPLETE |
| WP6 Scope Intake | COMPLETE |
| WP6 Scope Freeze | COMPLETE |
| WP6 OpenSpec | CREATED |
| WP6 OpenSpec Validation | PASS |
| WP6 Implementation Readiness | APPROVED |
| WP6 Implementation | IN PROGRESS |
| WP6 First Slice | PASS |
| WP6 First POC | PASS |
| WP6 Beta Follow-up | PASS |
| WP6 Validation | PASS |
| WP6 Closeout | COMPLETE |
| WP6 Merge | COMPLETE |
| WP7 Scope Intake | COMPLETE |
| WP7 Reuse Audit | COMPLETE |
| WP7 RC / GA Release Gate Freeze | COMPLETE |
| WP7 OpenSpec | CREATED |
| WP7 OpenSpec Validation | PASS |
| WP7 Implementation Readiness | APPROVED |
| WP7 Implementation | IN PROGRESS |
| WP7 First Slice | PASS |
| WP7 First POC | PASS |
| WP7 Beta Follow-up | PASS |
| WP7 Hardening Validation | PASS |
| WP7 Validation | PASS |
| WP7 Closeout | COMPLETE |
| WP7 Merge | COMPLETE |
| WP7 Feature Branch | CREATED AND PUSHED |
| RC Readiness Review | APPROVED |
| RC Activation / RC Release Preparation | COMPLETE |
| RC Package / Installer | PASS |
| RC Manifest / Checksums | PASS |
| RC Install / Upgrade / Rollback | PASS |
| RC Release Record | COMPLETE |
| RC / GA Execution | RC OBSERVATION COMPLETE |
| RC Tag | PRESENT |
| Observation | PASS |
| GA Readiness Review | APPROVED |
| GA Sign-off | APPROVED |
| GA Release Execution | COMPLETE |
| GA Tag | PRESENT |
| develop/v9 | UPDATED AND PUSHED |
| Workspace | CLEAN |
| Remote | SYNCED |
## Validation entries

| Entry ID | Validation Item | Status | Required Evidence | Owner Document |
|---|---|---|---|---|
| VL-001 | Approved baseline commit matches `develop/v8` HEAD before branch creation | PASS | `git switch develop/v8`, `git status`, `git rev-parse HEAD` | [`docs/v9/v9-wp0-activation-record.md`](./v9-wp0-activation-record.md) |
| VL-002 | Branch creation uses the exact approved baseline commit | PASS | `git switch -c develop/v9 106dc71b68c3c8b28abe328f6cf25de46794f97b` | [`docs/v9/v9-wp0-activation-record.md`](./v9-wp0-activation-record.md) |
| VL-003 | Remote branch push completes successfully | PASS | `git push -u origin develop/v9` | [`docs/v9/v9-wp0-activation-record.md`](./v9-wp0-activation-record.md) |
| VL-004 | ABI validation order is frozen | PASS | Validation baseline section | [`docs/v9/v9-wp0-activation-record.md`](./v9-wp0-activation-record.md) |
| VL-005 | No business runtime or later WP OpenSpec is introduced early | PASS | Branch history and doc review | [`docs/v9/v9-wp0-activation-record.md`](./v9-wp0-activation-record.md) |

## Validation order

WP0 freezes the following order and does not permit reordering without a change-control review:

```text
pnpm sqlite:ensure:node
→ Node tests
→ pnpm electron:rebuild
→ build
→ Playwright
```

## ABI control

The `better-sqlite3` Node / Electron ABI drift risk remains controlled but open until WP7 release hardening confirms the final runtime package.

## WP1 validation addendum

| Entry ID | Validation Item | Status | Required Evidence | Owner Document |
|---|---|---|---|---|
| VL-006 | Targeted typecheck and Vitest coverage for the directory slice | PASS | `pnpm typecheck`, `pnpm vitest run src/app/v9/directory/page.test.ts src/app/api/v9/directory/route.test.ts` | [`docs/v9/v9-implementation-ledger.md`](./v9-implementation-ledger.md) |
| VL-007 | Production build includes the V9 directory route | PASS | `pnpm build` | [`docs/v9/v9-implementation-ledger.md`](./v9-implementation-ledger.md) |
| VL-008 | Playwright main path, org isolation, lifecycle states, and dual-gate matrix pass | PASS | `pnpm playwright test e2e/v9-federated-directory.spec.ts --project=chromium` | [`docs/v9/v9-implementation-ledger.md`](./v9-implementation-ledger.md) |
| VL-009 | Suspended, revoked, and deprecated projection behavior remains org-scoped and read-only | PASS | `pnpm playwright test e2e/v9-federated-directory.spec.ts --project=chromium` | [`docs/v9/v9-wp1-closeout.md`](./v9-wp1-closeout.md) |
| VL-010 | WP1 closeout is merged into `develop/v9` and the governance records are normalized | PASS | Merge commit `267878b61110a6773ec198de09699c4d6261de24` and closeout record | [`docs/v9/v9-wp1-closeout.md`](./v9-wp1-closeout.md) |
| VL-011 | Targeted Vitest coverage for the federated capability supply-chain first slice | PASS | `pnpm vitest run src/server/v9/supply-chain/supply-chain-service.test.ts src/app/v9/supply-chain/page.test.ts src/app/api/v9/supply-chain/route.test.ts` | [`docs/v9/v9-implementation-ledger.md`](./v9-implementation-ledger.md) |
| VL-012 | Server build includes the new V9 supply-chain route and page skeleton | PASS | `pnpm build:server` | [`docs/v9/v9-implementation-ledger.md`](./v9/v9-implementation-ledger.md) |
| VL-013 | Default-off gate for the V9 supply-chain surface remains enforced by the dual flag check | PASS | `pnpm vitest run src/app/v9/supply-chain/page.test.ts src/app/api/v9/supply-chain/route.test.ts` | [`docs/v9/v9-implementation-ledger.md`](./v9/v9-implementation-ledger.md) |
| VL-014 | Playwright main path, org isolation, and lifecycle states pass | PASS | `pnpm playwright test e2e/v9-capability-supply-chain.spec.ts --project=chromium` | [`docs/v9/v9-wp2-closeout.md`](./v9-wp2-closeout.md) |
| VL-015 | Full build completes after clearing the local Electron ABI file lock | PASS | `pnpm build` | [`docs/v9/v9-wp2-closeout.md`](./v9-wp2-closeout.md) |
| VL-016 | WP3 OpenSpec proposal, design, tasks, and spec remain aligned | PASS | `docs/v9/v9-wp3-scope-intake-record.md`, `openspec/changes/add-federated-execution-evidence-exchange/*` | [`docs/v9/v9-wp3-openspec-validation.md`](./v9-wp3-openspec-validation.md) |
| VL-017 | WP3 reuse boundaries, security baseline, and no-new-runtime rules are explicit | PASS | `docs/v9/v9-wp3-scope-intake-record.md`, `docs/v9/v9-rfc.md` | [`docs/v9/v9-wp3-openspec-validation.md`](./v9-wp3-openspec-validation.md) |
| VL-018 | WP3 targeted service, page, and API Vitest coverage passes for the federated execution first slice | PASS | `corepack pnpm vitest run src/server/v9/federated-execution/federated-execution-service.test.ts src/app/v9/executions/page.test.ts src/app/api/v9/executions/route.test.ts src/app/api/v9/executions/detail-routes.test.ts` | [`docs/v9/v9-implementation-ledger.md`](./v9-implementation-ledger.md) |
| VL-019 | WP3 typecheck and production build pass after the federated execution first slice | PASS | `corepack pnpm typecheck`, `corepack pnpm build` | [`docs/v9/v9-implementation-ledger.md`](./v9/v9-implementation-ledger.md) |
| VL-020 | WP3 Playwright main-path validation passes for the federated execution first slice | PASS | `corepack pnpm playwright test e2e/v9-federated-execution.spec.ts --project=chromium` | [`docs/v9/v9-implementation-ledger.md`](./v9/v9-implementation-ledger.md) |
| VL-021 | WP3 first POC invocation, cancel, binding, artifact, evidence, and organization isolation checks pass | PASS | `corepack pnpm vitest run src/app/api/v9/executions/route.test.ts src/app/api/v9/executions/cancel-route.test.ts`, `corepack pnpm playwright test e2e/v9-federated-execution.spec.ts --project=chromium` | [`docs/v9/v9-implementation-ledger.md`](./v9/v9-implementation-ledger.md) |
| VL-022 | WP3 recovery / replay projection, replay and anomaly evidence, and revocation / timeout rejection checks pass | PASS | `corepack pnpm vitest run src/app/v9/executions/page.test.ts src/server/v9/federated-execution/federated-execution-service.test.ts src/app/api/v9/executions/route.test.ts src/app/api/v9/executions/detail-routes.test.ts src/app/api/projects/[id]/recovery/route.test.ts` | [`docs/v9/v9-wp3-beta-follow-up-review.md`](./v9-wp3-beta-follow-up-review.md) |
| VL-023 | WP3 beta follow-up typecheck and production build pass after the recovery / replay expansion | PASS | `corepack pnpm typecheck`, `corepack pnpm build` | [`docs/v9/v9-wp3-beta-follow-up-review.md`](./v9-wp3-beta-follow-up-review.md) |
| VL-024 | WP3 beta follow-up Playwright main-path validation passes with recovery checkpoint coverage | PASS | `corepack pnpm playwright test e2e/v9-federated-execution.spec.ts --project=chromium` | [`docs/v9/v9-wp3-beta-follow-up-review.md`](./v9/v9-wp3-beta-follow-up-review.md) |
| VL-025 | WP4 final validation covers deterministic execution-to-usage binding, attribution, budgets, lineage, isolation, RBAC, duplicate gates, and failure states | PASS | `corepack pnpm sqlite:ensure:node`, `corepack pnpm typecheck`, `corepack pnpm lint`, `corepack pnpm vitest run src/server/v9/cost/cost-boundary-service.test.ts src/app/api/v9/cost/route.test.ts src/app/v9/cost/page.test.ts`, `corepack pnpm electron:rebuild`, `corepack pnpm build`, `corepack pnpm exec playwright test e2e/v9-cost-boundary-poc.spec.ts --project=chromium`, `git diff --check`, `git status` | [`docs/v9/v9-wp4-validation.md`](./v9-wp4-validation.md) |
| VL-026 | WP4 post-merge verification passes on `develop/v9` after closeout and merge completion | PASS | `corepack pnpm typecheck`, `corepack pnpm lint`, `corepack pnpm vitest run src/server/v9/cost/cost-boundary-service.test.ts src/app/api/v9/cost/route.test.ts src/app/v9/cost/page.test.ts`, `corepack pnpm build`, `corepack pnpm exec playwright test e2e/v9-cost-boundary-poc.spec.ts --project=chromium`, `git diff --check`, `git status` | [`docs/v9/v9-wp4-closeout.md`](./v9-wp4-closeout.md) |
| VL-027 | WP5 first slice covers the read-only settlement projection, org-scoped reputation and renewal signals, evidence-backed lifecycle feedback, and the default-off feature gate | PASS | `corepack pnpm vitest run src/app/v9/settlement/page.test.ts src/app/api/v9/settlement/route.test.ts`, `corepack pnpm typecheck`, `corepack pnpm build`, `corepack pnpm exec playwright test e2e/v9-partner-settlement.spec.ts --project=chromium`, `git diff --check` | [`docs/v9/v9-wp5-first-slice-review.md`](./v9-wp5-first-slice-review.md) |
| VL-028 | WP5 first POC covers lineage binding, eligibility states, org isolation, missing-lineage rejection, disputed usage, suspended partner rejection, capability-gap rejection, and Playwright evidence-backed settlement flow | PASS | `corepack pnpm vitest run src/app/v9/settlement/page.test.ts src/app/api/v9/settlement/route.test.ts`, `corepack pnpm typecheck`, `corepack pnpm build`, `corepack pnpm exec playwright test e2e/v9-partner-settlement.spec.ts --project=chromium`, `git diff --check` | [`docs/v9/v9-wp5-first-poc-review.md`](./v9-wp5-first-poc-review.md) |
| VL-029 | WP5 beta follow-up covers reputation and renewal projections, lifecycle feedback, revoked partner rejection, capability deprecation, cost evidence mismatch, stale attribution, expired approval, and UI / API / Playwright evidence | PASS | `corepack pnpm vitest run src/app/v9/settlement/page.test.ts src/app/api/v9/settlement/route.test.ts`, `corepack pnpm typecheck`, `corepack pnpm build`, `corepack pnpm exec playwright test e2e/v9-partner-settlement.spec.ts --project=chromium`, `git diff --check` | [`docs/v9/v9-wp5-beta-follow-up-review.md`](./v9-wp5-beta-follow-up-review.md) |
| VL-030 | WP5 final validation covers settlement draft lineage, cost attribution trace preservation, reputation / renewal traceability, partner lifecycle consistency, RBAC, isolation, deterministic exceptions, and no real settlement execution | PASS | `corepack pnpm typecheck`, `corepack pnpm lint`, `corepack pnpm vitest run src/app/v9/settlement/page.test.ts src/app/api/v9/settlement/route.test.ts`, `corepack pnpm build`, `corepack pnpm exec playwright test e2e/v9-partner-settlement.spec.ts --project=chromium`, `git diff --check`, `git status` | [`docs/v9/v9-wp5-validation.md`](./v9-wp5-validation.md) |
| VL-031 | WP5 post-merge verification passes on `develop/v9` after closeout, merge completion, and scope intake authorization | PASS | `corepack pnpm typecheck`, `corepack pnpm lint`, `corepack pnpm vitest run src/app/v9/settlement/page.test.ts src/app/api/v9/settlement/route.test.ts`, `corepack pnpm build`, `corepack pnpm exec playwright test e2e/v9-partner-settlement.spec.ts --project=chromium`, `git diff --check`, `git status` | [`docs/v9/v9-wp5-closeout.md`](./v9-wp5-closeout.md) |
| VL-032 | WP6 first slice covers the read-only validation projection, org-scoped partner feedback, capability adoption, evidence review, and the default-off feature gate | PASS | `corepack pnpm vitest run src/app/api/v9/validation/route.test.ts src/app/v9/validation/page.test.ts`, `corepack pnpm typecheck`, `corepack pnpm build`, `corepack pnpm exec playwright test e2e/v9-customer-validation.spec.ts --project=chromium`, `git diff --check` | [`docs/v9/v9-wp6-first-slice-review.md`](./v9-wp6-first-slice-review.md) |
| VL-033 | WP6 first POC covers validation lifecycle detail paths, partner feedback loop, capability adoption signals, evidence review completeness, network operations projection, org isolation, deterministic exception states, and Playwright evidence | PASS | `corepack pnpm vitest run src/app/api/v9/validation/route.test.ts src/app/api/v9/validation/[id]/route.test.ts src/app/v9/validation/page.test.ts`, `corepack pnpm typecheck`, `corepack pnpm build`, `corepack pnpm exec playwright test e2e/v9-customer-validation.spec.ts --project=chromium`, `git diff --check` | [`docs/v9/v9-wp6-first-poc-review.md`](./v9-wp6-first-poc-review.md) |
| VL-034 | WP6 beta follow-up covers validation history / trend, lifecycle completion, partner feedback loop, adoption lineage, expanded deterministic exception states, org isolation, UI / API failure states, and Playwright evidence | PASS | `corepack pnpm vitest run src/app/api/v9/validation/route.test.ts src/app/api/v9/validation/[id]/route.test.ts src/app/v9/validation/page.test.ts`, `corepack pnpm typecheck`, `corepack pnpm build`, `corepack pnpm exec playwright test e2e/v9-customer-validation.spec.ts --project=chromium`, `git diff --check` | [`docs/v9/v9-wp6-beta-follow-up-review.md`](./v9-wp6-beta-follow-up-review.md) |
| VL-035 | WP6 final validation covers validation lineage binding, cost / usage trace preservation, partner evidence traceability, lifecycle consistency, RBAC / isolation, deterministic exception states, and no real settlement or payment execution | PASS | `corepack pnpm sqlite:ensure:node`, `corepack pnpm vitest run src/app/api/v9/validation/route.test.ts src/app/api/v9/validation/[id]/route.test.ts src/app/v9/validation/page.test.ts`, `corepack pnpm typecheck`, `corepack pnpm sqlite:ensure:electron`, `corepack pnpm build`, `corepack pnpm exec playwright test e2e/v9-customer-validation.spec.ts --project=chromium`, `git diff --check` | [`docs/v9/v9-wp6-validation.md`](./v9-wp6-validation.md) |
| VL-036 | WP7 OpenSpec proposal, design, tasks, and spec remain aligned and the RC / GA release-control boundary is frozen | PASS | `docs/v9/v9-wp7-openspec-validation.md`, `docs/v9/v9-wp7-scope-intake-record.md`, `docs/v9/v9-wp7-reuse-audit.md`, `docs/v9/v9-wp7-rc-ga-release-gate-freeze.md`, `openspec/changes/add-v9-rc-ga-hardening/*` | [`docs/v9/v9-wp7-openspec-validation.md`](./v9-wp7-openspec-validation.md) |
| VL-037 | WP7 implementation readiness confirms the frozen RC / GA lane is safe to branch once authorization is granted | PASS | `docs/v9/v9-wp7-implementation-readiness-review.md`, `docs/v9/v9-wp7-openspec-validation.md`, `docs/v9/v9-wp7-scope-intake-record.md`, `docs/v9/v9-wp7-reuse-audit.md`, `docs/v9/v9-wp7-rc-ga-release-gate-freeze.md` | [`docs/v9/v9-wp7-implementation-readiness-review.md`](./v9-wp7-implementation-readiness-review.md) |
| VL-038 | WP7 first implementation slice preserves deterministic ABI order, release-control gate checks, and forbidden RC / GA execution boundaries | PASS | `node scripts/run-v9-rc-ga-hardening.mjs --allow-dirty`, `corepack pnpm vitest run src/server/v9/rc-ga-hardening-gate.test.ts --maxWorkers=1` | [`docs/v9/v9-wp7-hardening-gate-evidence.md`](./v9-wp7-hardening-gate-evidence.md) |
| VL-039 | WP7 hardening follow-up covers Playwright release smoke, production audit, evidence checklist, and failure recovery validation | PASS | `corepack pnpm exec playwright test e2e/v9-rc-ga-hardening.spec.ts --project=chromium`, `node scripts/run-v9-rc-ga-hardening.mjs --allow-dirty`, `node scripts/verify-v9-rc-ga-hardening-evidence.mjs`, `corepack pnpm vitest run src/server/v9/rc-ga-hardening-core.test.ts --maxWorkers=1` | [`docs/v9/v9-wp7-hardening-gate-evidence.md`](./v9-wp7-hardening-gate-evidence.md) |
| VL-040 | WP7 final validation covers fail-fast gate coverage, failure recovery, release smoke, production audit, evidence checklist, workspace enforcement, and no tag side effects | PASS | `node scripts/run-v9-rc-ga-hardening.mjs`, `corepack pnpm vitest run src/server/v9/rc-ga-hardening-core.test.ts --maxWorkers=1`, `corepack pnpm exec playwright test e2e/v9-rc-ga-hardening.spec.ts --project=chromium --reporter=line`, `node scripts/verify-v9-rc-ga-hardening-evidence.mjs`, `corepack pnpm audit --prod --registry=https://registry.npmjs.org`, `git diff --check`, `git status` | [`docs/v9/v9-wp7-validation.md`](./v9-wp7-validation.md) |
| VL-041 | WP7 closeout confirms validation pass, merge readiness, and RC / GA boundary retention | PASS | `docs/v9/v9-wp7-closeout.md` | [`docs/v9/v9-wp7-closeout.md`](./v9-wp7-closeout.md) |
| VL-042 | WP7 post-merge verification passes on `develop/v9` after merge completion and branch sync | PASS | `node scripts/run-v9-rc-ga-hardening.mjs`, `git diff --check`, `git status` | [`docs/v9/v9-wp7-merge.md`](./v9-wp7-merge.md) |
| VL-043 | WP7 RC readiness review confirms validation, closeout, and merge completion without starting RC execution | PASS | `docs/v9/v9-wp7-rc-readiness-review.md` | [`docs/v9/v9-wp7-rc-readiness-review.md`](./v9-wp7-rc-readiness-review.md) |

## Closure rule

The validation ledger closes WP0 once:

- The branch was created from the approved baseline commit.
- The branch was pushed.
- The workspace is clean.
- The validation baseline is frozen.
- The activation record is updated to show WP0 complete.
- The WP1 closeout record is complete and merged into `develop/v9`.
- The WP2 closeout record is complete and merged into `develop/v9`.
