# AgentHub Release And V2.1 FDS Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clear the actionable release/v2.1/OpenSpec backlog by adding the missing FDS integration, closing stale OpenSpec checkboxes with evidence, and refreshing release docs around the remaining external provider gate.

**Architecture:** Keep AgentHub as the runtime shell. Add `fds_sim` as a normal L3 tool with bounded local process execution, register it in the existing tool registry, expose it through a built-in FDS agent and built-in skill, and keep provider smoke as a configuration-gated release check rather than a code-complete claim.

**Tech Stack:** Next.js 16, React 19, TypeScript strict mode, Drizzle/SQLite, Vitest, Playwright, PowerShell on Windows.

## Archive Status

This plan is complete and retained as release history only. The active tracker for any remaining follow-up is `docs/superpowers/plans/2026-06-24-agenthub-post-rc2-continuation.md`.

---

### Task 1: Environment And Release Gate Baseline

**Files:**
- Read: `docs/runbooks/local-dev-server.md`
- Read: `docs/runbooks/real-agent-smoke.md`
- Modify: `docs/validation/native-multi-agent-v1-release-summary.md`
- Modify: `docs/validation/native-multi-agent-v1-acceptance.md`

- [x] **Step 1: Identify AgentHub dev-server processes holding `better-sqlite3`**

Run:

```powershell
Get-CimInstance Win32_Process |
  Where-Object { $_.Name -match 'node|electron' -and $_.CommandLine -like '*bitdance-agenthub*' } |
  Select-Object ProcessId,Name,CommandLine
```

Expected: list only AgentHub-related Node processes that can be stopped before ABI repair.

- [x] **Step 2: Stop only AgentHub dev-server processes if needed**

Run:

```powershell
Stop-Process -Id <AgentHubProcessIds> -Force
```

Expected: the AgentHub dev-server processes exit. Do not stop unrelated MCP filesystem or external server processes.

- [x] **Step 3: Restore Node ABI and run provider readiness**

Run:

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
pnpm sqlite:ensure:node
pnpm validation:provider-smoke:check
```

Expected: `sqlite:ensure:node` succeeds. Provider readiness either passes if credentials are configured or reports missing `AGENTHUB_REAL_SMOKE_*` / provider key without printing secrets.

### Task 2: FDS Tool Test First

**Files:**
- Create: `src/server/tools/fds-sim.test.ts`
- Create: `src/server/tools/fds-sim.ts`
- Modify: `src/server/tools/registry.ts`

- [x] **Step 1: Write failing tests for list, validation, binary resolution, and command argument safety**

Add tests that cover:

```typescript
it('lists fds cases without requiring the fds binary')
it('rejects case paths outside the configured case directory')
it('returns a clear error when the fds binary is missing')
it('registers fds_sim in the tool registry')
```

- [x] **Step 2: Run focused tests and verify RED**

Run:

```powershell
pnpm exec vitest run src/server/tools/fds-sim.test.ts
```

Expected: fails because `src/server/tools/fds-sim.ts` and registry wiring do not exist yet.

- [x] **Step 3: Implement minimal `fds_sim` tool**

Implement commands:

- `list_cases`: scan `FDS_CASE_DIR` or `E:\pyrosim` for bounded `.fds` files and return relative paths.
- `validate`: run FDS with a short timeout against the selected `.fds` file when a binary exists.
- `run`: run FDS with bounded timeout.
- `mesh_check` and `analyze_plume`: provide deterministic file/log summaries without requiring long simulation.

- [x] **Step 4: Register the tool**

Modify `src/server/tools/registry.ts` to import and register `fdsSimTool`.

- [x] **Step 5: Run focused tests and verify GREEN**

Run:

```powershell
pnpm exec vitest run src/server/tools/fds-sim.test.ts
```

Expected: all focused FDS tests pass.

### Task 3: FDS Built-In Agent And Skill

**Files:**
- Modify: `src/db/builtin-agents.ts`
- Modify: `src/db/builtin-agent-skills.ts`
- Test: existing bootstrap/skill tests

- [x] **Step 1: Write or extend tests for seeded FDS agent and skill**

Run an existing focused test or add assertions that `ag_fds_engineer` references `fds_sim`, and that the FDS skill exists with relevant trigger keywords.

- [x] **Step 2: Verify RED**

Run:

```powershell
pnpm exec vitest run src/db/bootstrap.test.ts src/server/skill-service.test.ts
```

Expected: new assertions fail before the agent/skill exists.

- [x] **Step 3: Add `ag_fds_engineer` and `sk_fds_simulation`**

Add the built-in agent and skill using the existing `ag_etf_analyst` and `sk_etf_backtest` patterns.

- [x] **Step 4: Verify GREEN**

Run:

```powershell
pnpm exec vitest run src/db/bootstrap.test.ts src/server/skill-service.test.ts
```

Expected: focused tests pass.

### Task 4: Specs And Docs Sync

**Files:**
- Modify: `specs/07-tools.md`
- Modify: `specs/10-agent-builder.md` or relevant built-in agent docs if needed
- Modify: `README.md`
- Modify: `OVERVIEW.md`
- Modify: `docs/AgentHub-v2.1-roadmap.md`
- Modify: `docs/PRD-AgentHub-v2.1-productization-ecosystem.md`
- Modify: `docs/PRD-AgentHub-v2.1-deep.md`

- [x] **Step 1: Document `fds_sim` tool contract**

Update the tool list with command names, inputs, timeout behavior, workspace/case path safety, and external binary requirements.

- [x] **Step 2: Mark v2.1 roadmap B2 as implemented or implementation-in-progress with evidence**

Do not leave A1/A2/A3/A4/B1 as future work when code already landed.

- [x] **Step 3: Keep release docs precise**

State that formal v1.0 remains gated on provider smoke credentials and that interactive/browser OAuth is implemented for SSE Authorization Code + PKCE while SSE `client_credentials` is also implemented.

### Task 5: OpenSpec Residual Checkboxes

**Files:**
- Modify: `openspec/changes/add-task-contract-artifact-handoff/tasks.md`
- Modify: `openspec/changes/enhance-ppt-design-dsl/tasks.md`

- [x] **Step 1: Run focused task-contract regression tests**

Run:

```powershell
pnpm exec vitest run src/server/dispatch-plan.test.ts src/server/dispatch-run-evidence.test.ts src/server/agent-runner-handoff.test.ts
```

Expected: pass, or if a named file does not exist, use the closest focused existing tests and record the exact command.

- [x] **Step 2: Run focused PPT tests**

Run:

```powershell
pnpm exec vitest run src/shared/ppt-normalize.test.ts src/server/ppt-export.test.ts
pnpm typecheck
```

Expected: pass.

- [x] **Step 3: Manually inspect enhanced PPT behavior**

Use existing preview/export tests and code inspection to verify long text is bounded in preview styles and editable export produces non-empty PPTX. If browser/manual file opening is unavailable, record that limitation and keep the checkbox open only if there is no equivalent evidence.

### Task 6: Full Verification

**Files:**
- No code files unless verification reveals defects.

- [x] **Step 1: Run validation chain**

Run:

```powershell
pnpm typecheck
pnpm test
pnpm lint
pnpm build
pnpm sqlite:ensure:node
```

Expected: commands pass, except provider smoke remains skipped/blocked only by missing external credentials.

- [x] **Step 2: Run applicable E2E**

Run:

```powershell
$env:AGENTHUB_E2E_BROWSER_CHANNEL="chrome"
pnpm exec playwright test e2e/native-handoff.spec.ts e2e/native-blocker.spec.ts --project=chromium
pnpm exec playwright test e2e/native-real-provider-smoke.spec.ts --project=chromium
```

Expected: native handoff/blocker pass; provider smoke either passes with configured credentials or skips with explicit readiness reason.

- [x] **Step 3: Decide next plan**

If all local work passes and provider credentials are still missing, next plan is either configure provider smoke credentials or start the next v2.1 productization track after B2, such as FDS background-run polling or instance sharing.

Observed results on 2026-06-26:

- Focused Vitest: 8 files / 90 tests passed.
- `pnpm typecheck`: passed.
- `pnpm test`: 56 files passed, 423 passed, 1 skipped.
- `pnpm lint`: passed with 0 errors and 7 warnings.
- `pnpm build`: passed.
- `pnpm sqlite:ensure:node`: passed after build restored Electron ABI.
- Native handoff/blocker Playwright: 7 passed.
- Provider readiness: not ready; missing `AGENTHUB_REAL_SMOKE_PROVIDER` and `AGENTHUB_REAL_SMOKE_MODEL`.
- Provider smoke Playwright: 1 skipped due missing provider configuration.
