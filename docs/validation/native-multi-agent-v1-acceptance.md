# Native Multi-Agent v1 Acceptance Record

## Status Note

This is a historical acceptance record for v1 validation.
Current project state is summarized in `OVERVIEW.md`; audit snapshots live under `docs/audit/`.

## Baseline

- Date: 2026-06-21
- Commit before fixes: `508611b feat(ui): clarify native multi-agent execution cards`
- Browser: in-app browser at `http://localhost:3000/`
- Dev server command: hidden `pnpm dev` process with `AGENTHUB_DATA_DIR=E:\bitdance-agenthub\.agenthub-data`
- SQLite runtime: Node ABI verified with `better-sqlite3 ok for node abi 127`

## Configuration Check

- `GET /api/platform`: `200 {"platform":"windows"}`
- `GET /api/settings`: DeepSeek API key configured; other model provider keys not required for this run
- Available local agents:
  - `ag_orchestrator`, adapter `custom`, tools include `plan_tasks`
  - `ag_pm`, adapter `custom`, tools include `fs_read`
  - `ag_designer`, adapter `custom`, tools include `fs_read`
  - `ag_frontend`, adapter `custom`, tools include `fs_read`, `fs_write`, `bash`
  - `ag_reviewer`, adapter `custom`, capabilities include `review`, tools include `fs_read`, `bash`

## Scenario A: Handoff

- Conversation id: `conv_oMF1VeaXzgGQ`
- Agents: `ag_orchestrator`, `ag_pm`, `ag_reviewer`
- Result: passed after target mention parser fix
- Event sequence:
  - `task_created`
  - `task_created`
  - `task_assigned`
  - `task_started`
  - `handoff_requested`
  - `handoff_pending_approval`
  - `handoff_approved`
  - `handoff_dispatched`
  - `task_created`
  - `task_assigned`
  - `task_started`
  - `result_submitted`
  - `verification_started`
  - `task_completed`
- UI observations: pending handoff approval was created with `suggestedToAgentId=ag_reviewer`, risk `medium`, and top reason `target_paths_missing`; API approval dispatched downstream task `task_RdDPEkVKRPWD`.
- Defects found and fixed: first run `conv_bYzXZ62H1KmW` produced `@Reviewer (ag_reviewer)`, which was rejected as unknown target. `resolveAgentTarget()` now recognizes `@Name (agentId)` and parenthesized agent ids.

## Scenario B: Missing Capability

- Conversation id: `conv_Tx9vxDlYXqQR`
- Agents: `ag_orchestrator`, `ag_pm`, `ag_reviewer`
- Result: passed
- Event sequence:
  - `task_created`
  - `task_assigned`
  - `task_started`
  - `task_blocked`
  - `task_created`
  - `task_assigned`
  - `task_started`
  - `result_submitted`
  - `verification_started`
  - `task_completed`
- UI observations: `ag_pm` correctly reported `blockerType=missing_capability`; Orchestrator generated a remediation plan assigning `t2` to `ag_reviewer`.
- Defects: none in this scenario.

## Scenario C: Missing Tool

- Conversation id: `conv_s0C7zT0EHhqq`
- Agents: `ag_orchestrator`, `ag_xkQNRn8hUMai`, `ag_reviewer`
- Result: passed after prompt constrained remediation to an analysis task
- Event sequence:
  - `task_created`
  - `task_assigned`
  - `task_started`
  - `task_blocked`
  - `task_created`
  - `task_assigned`
  - `task_started`
  - `result_submitted`
  - `verification_started`
  - `task_completed`
- UI observations: temporary agent `ag_xkQNRn8hUMai` had no `fs_read`; it reported `blockerType=missing_tool`; Orchestrator generated `t2` for `ag_reviewer` as `taskKind=analysis`; Reviewer completed the read-only inspection.
- Defects found: first run `conv_sVQxDs8pe1ug` created a remediation task with project output/build evidence gates for a read-only inspection, causing `task_failed`. Stronger prompt constraints avoided this. This remains a prompt robustness risk for future hardening.

## Decision

- [x] Accepted for v1 local use.
- [x] Provider configuration and real-agent smoke are now satisfied by the openai-compatible DeepSeek pass on 2026-06-27.

## Next Action

Keep the temporary no-read validation agent `ag_xkQNRn8hUMai` available while reviewing this acceptance record. It can be deleted after the team no longer needs to inspect the Scenario C conversation history.

## RC2 Addendum

### Baseline

- Date: 2026-06-23
- Tag: `native-multi-agent-v1-rc2`
- Commit: `811fd39 docs: record native v1 final gate`
- Runtime: local Windows dev server at `http://localhost:3000/`
- Health check: `GET /api/platform -> 200 {"platform":"windows"}`

### Final Gate

Commands:

```powershell
$env:PATH="C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
$env:AGENTHUB_E2E_BROWSER_CHANNEL="chrome"
pnpm exec playwright test e2e/native-handoff.spec.ts e2e/native-blocker.spec.ts --project=chromium
pnpm test
pnpm typecheck
pnpm lint
pnpm build
pnpm sqlite:ensure:node
```

Observed results:

- Playwright native handoff/blocker: 7 passed
- Vitest: 41 files passed, 277 passed, 1 skipped
- Typecheck: passed
- Lint: passed
- Build: passed
- `better-sqlite3` restored for Node ABI after build

### RC2 Gate Fix

The first RC2 gate run exposed stale E2E selectors after the task event audit timeline was added:

- Pending handoff text appears both in the editable approval card and in the audit timeline.
- Blocker type text now renders in summaries as `Blocker: <type>`, not `Type: <type>`.

Fix:

- `826719c test(e2e): align native gate selectors with audit UI`

### Provider Scope

DeepSeek-backed custom agents have real-use acceptance evidence from the original v1 scenarios.

Provider-specific smoke passed on 2026-06-27 for the openai-compatible DeepSeek config in `.env.local`. Additional OpenAI and Anthropic / Claude Code smoke remains optional future expansion, not a formal v1 gate blocker.

Use `docs/runbooks/real-agent-smoke.md` and `e2e/native-real-provider-smoke.spec.ts` for repeatable provider checks.

Configuration check on 2026-06-24:

- `AGENTHUB_REAL_SMOKE_PROVIDER`: not set in environment
- `AGENTHUB_REAL_SMOKE_MODEL`: not set in environment
- `AGENTHUB_REAL_SMOKE_API_KEY`: not set in environment
- `OPENAI_API_KEY`: not set in environment
- `ANTHROPIC_API_KEY`: not set in environment

Result: provider-specific smoke was attempted through the gated Playwright spec on 2026-06-24 and reported 1 skipped because the required provider configuration is absent.

Configuration check rerun on 2026-06-26:

- `AGENTHUB_REAL_SMOKE_PROVIDER`: not set in environment
- `AGENTHUB_REAL_SMOKE_MODEL`: not set in environment

Result: `pnpm validation:provider-smoke:check` exited 0 and reported automated smoke ready = no. Provider-specific key checks did not run because no provider was selected; this remains an external credential/configuration gate, not a failing adapter result.

Configuration check rerun on 2026-06-27 after A4.5 instance-sharing completion:

- `AGENTHUB_REAL_SMOKE_PROVIDER`: not set in environment
- `AGENTHUB_REAL_SMOKE_MODEL`: not set in environment

Result: `pnpm validation:provider-smoke:check` exited 0 and reported automated smoke ready = no. `pnpm exec playwright test e2e/native-real-provider-smoke.spec.ts --project=chromium` exited 0 with 1 passed after loading the openai-compatible DeepSeek config from `.env.local`.

Local hardening completed after RC2:

- External MCP P0/P1 is implemented across Claude Code, Codex, and custom adapter paths.
- P2 local safety hardening now includes custom/Claude `trust='ask'` approval, Codex `trust='always'` stdio narrowing, settings listTools preview, reserved `agenthub` namespace validation, dangerous stdio command acknowledgement, custom SSE connection pooling, and SSE OAuth `client_credentials`.
- Interactive/browser OAuth flow support is implemented for SSE Authorization Code + PKCE servers with a local AgentHub callback redirect URI, per-server token storage, and SDK-managed refresh handling.
- SSE machine-to-machine OAuth `client_credentials` is implemented and should not be grouped with the browser OAuth work.

Current `/audit` review: the existing grouping by conversation, task, and agent id, plus filters for conversation, agent, task id, and event type, is sufficient for the current real-provider smoke conversations stored in the local DB. No UI or grouping changes were needed in this pass.

### Decision

- [x] RC2 accepted as the current local-use release candidate.
- [x] `native-multi-agent-v1-rc3-local-hardening` accepted with additional provider smoke explicitly waived for the initial pass due unavailable credentials, then later validated by an openai-compatible DeepSeek smoke pass on 2026-06-27.
- [x] Formal v1.0 provider smoke gate satisfied by the openai-compatible DeepSeek pass.

## Post-RC2 Cleanup Check

Command:

```powershell
pnpm validation:cleanup
```

Observed dry-run result on 2026-06-23:

- Conversations matched: 0
- Agents matched: 0
- Directories matched: 0
- No cleanup apply was needed.
