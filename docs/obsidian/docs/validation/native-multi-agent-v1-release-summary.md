# Native Multi-Agent v1 Release Summary

## Status Note

This is a historical release record for the native multi-agent v1 gate.
Current project state is summarized in `OVERVIEW.md`; audit snapshots live under `docs/audit/`.

## Release Candidate

- Candidate: `native-multi-agent-v1-rc3-local-hardening`
- Baseline commit: `811fd39 docs: record native v1 final gate`
- Date: 2026-06-24
- Runtime: local Windows dev server at `http://localhost:3000/`
- Health check: `GET /api/platform -> 200 {"platform":"windows"}`

## Decision

Native Multi-Agent v1 is accepted as a local-hardening release candidate.

This RC3 record intentionally waived additional provider-specific smoke for the first pass because no extra OpenAI / OpenAI-compatible / Anthropic credentials were available in the environment at that time. A later openai-compatible DeepSeek smoke pass on 2026-06-27 satisfied the formal v1 provider gate. The remaining interactive/browser OAuth work for external MCP has since been implemented for SSE Authorization Code + PKCE servers and does not block the v1 provider gate.

The core loop is working with real custom agents backed by DeepSeek:

1. Orchestrator creates a pending dispatch plan.
2. User approves the plan.
3. Child agents execute tasks.
4. Agents report handoff or blockers through `report_task_status`.
5. AgentHub records durable task events.
6. Pending handoff approval can dispatch a downstream task.
7. Downstream agents complete through `report_task_result`.
8. Missing capability and missing tool blockers can trigger remediation plans and complete.

## Acceptance Evidence

Detailed record: `docs/validation/native-multi-agent-v1-acceptance.md`

Real-agent DeepSeek conversations:

- Handoff: `conv_oMF1VeaXzgGQ`
- Missing capability remediation: `conv_Tx9vxDlYXqQR`
- Missing tool remediation: `conv_s0C7zT0EHhqq`

Automated release gate snapshot:

- Playwright native handoff/blocker: 7 passed
- Vitest: 48 files passed, 333 passed, 1 skipped
- Typecheck: passed
- Lint: passed with 0 errors and 3 existing warnings
- Build: passed
- Node SQLite ABI restored after build

Validated event sequences:

- Handoff:
  - `task_created`
  - `task_assigned`
  - `task_started`
  - `handoff_requested`
  - `handoff_pending_approval`
  - `handoff_approved`
  - `handoff_dispatched`
  - `result_submitted`
  - `verification_started`
  - `task_completed`

- Missing capability:
  - `task_created`
  - `task_assigned`
  - `task_started`
  - `task_blocked`
  - remediation `task_created`
  - remediation `task_assigned`
  - remediation `task_started`
  - `result_submitted`
  - `verification_started`
  - `task_completed`

- Missing tool:
  - `task_created`
  - `task_assigned`
  - `task_started`
  - `task_blocked`
  - remediation `task_created`
  - remediation `task_assigned`
  - remediation `task_started`
  - `result_submitted`
  - `verification_started`
  - `task_completed`

## Fixes From Real Validation And RC2 Gate

Real validation found a target-resolution defect:

- Input: `@Reviewer (ag_reviewer)`
- Previous behavior: rejected as an unknown target.
- Fixed behavior: `resolveAgentTarget()` recognizes parenthesized agent ids and resolves to `ag_reviewer`.

Real validation also found an operations issue:

- `.agenthub-data/**` runtime files were included in ESLint after real use generated deployment/workspace JS files.
- Fixed behavior: `.agenthub-data/**` and `.agenthub-data-e2e/**` are globally ignored by ESLint.

RC2 gate found stale E2E selectors after the task event audit timeline was added:

- Pending handoff text now appears in both the approval card and the audit timeline.
- Blocker summaries now render as `Blocker: <type>`.
- Fixed behavior: E2E selectors target the pending handoff card specifically and assert current blocker text.

## Completed Post-RC1 Hardening

- Visible permission matrix controls in agent creation and editing.
- Per-agent workspace path allowlist model, policy enforcement, and UI configuration.
- Agent detail popovers show full-workspace vs restricted workspace scope.
- Task event audit timeline is visible in the conversation execution surface.
- The timeline now includes a compact per-agent event summary with task count, event count, and latest event.
- Validation cleanup tooling is available via `pnpm validation:cleanup`.
- Final release gate is recorded in the implementation plan.
- External MCP P2 local hardening: dangerous stdio command acknowledgement and custom SSE connection pooling.
- Standalone audit page exists at `/audit`.

## Remaining Risks

- Provider coverage is now partially expanded. DeepSeek-backed custom agents still have real-use evidence, and the openai-compatible DeepSeek smoke pass on 2026-06-27 satisfied the formal v1 provider gate. OpenAI and Anthropic / Claude Code remain future cross-provider expansion coverage, not a blocker for this release line.
- Scenario C originally required prompt constraints to keep the remediation task as `taskKind=analysis`. Tests now cover read-only remediation downgrade behavior, but provider-specific prompting may still expose drift.
- Standalone auditability now exists at `/audit`, grouped by conversation, task, and agent id, with filters for conversation, agent, task id, and event type. Current real-provider smoke data in the local DB reviews cleanly with this shape, so no audit grouping or filter changes were required in this pass.
- External MCP P0/P1 is implemented across Claude Code, Codex, and custom adapter paths. `trust='ask'` per-tool approval is implemented for custom and Claude Code; Codex only exposes `trust='always'` stdio MCP servers. Settings-page connection/listTools preview, dangerous stdio command acknowledgement, reserved `agenthub` namespace validation, custom SSE connection pooling, SSE OAuth `client_credentials`, and SSE browser OAuth Authorization Code + PKCE support are implemented.
- Cleanup dry-run on 2026-06-23 matched 0 validation conversations, 0 agents, and 0 directories; no cleanup apply was needed.

## Verification Commands

Final RC2 gate:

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

- Playwright: 7 tests passed.
- Full Vitest: 48 files passed, 333 tests passed, 1 skipped. Snapshot measured on 2026-06-24 after External MCP P2 dangerous command prompt, SSE pooling, and SSE OAuth client_credentials hardening.
- Typecheck: passed.
- Lint: passed with 0 errors and 3 existing warnings (`e2e/artifacts.spec.ts`, `src/server/ppt-export.ts`, `src/server/tools/bash.ts`).
- Build: passed.
- Node SQLite ABI restored after build.
- Provider smoke readiness check on 2026-06-24: not ready because `AGENTHUB_REAL_SMOKE_PROVIDER`, `AGENTHUB_REAL_SMOKE_MODEL`, and provider key env vars are not configured in the current environment.
- Gated provider Playwright smoke on 2026-06-24: `pnpm exec playwright test e2e/native-real-provider-smoke.spec.ts --project=chromium` reported 1 skipped because the required provider configuration was absent.
- Provider smoke readiness check rerun on 2026-06-26 after restoring Node SQLite ABI: `pnpm validation:provider-smoke:check` exited 0 and reported automated smoke ready = no. Missing environment values were `AGENTHUB_REAL_SMOKE_PROVIDER=openai|openai-compatible|anthropic` and `AGENTHUB_REAL_SMOKE_MODEL`; provider-specific key checks did not run because no provider was selected.
- Provider smoke readiness check rerun on 2026-06-27 after A4.5 instance-sharing completion: `pnpm validation:provider-smoke:check` exited 0 and reported automated smoke ready = no. Missing values remain `AGENTHUB_REAL_SMOKE_PROVIDER=openai|openai-compatible|anthropic` and `AGENTHUB_REAL_SMOKE_MODEL`.
- Gated provider Playwright smoke rerun on 2026-06-27: `pnpm exec playwright test e2e/native-real-provider-smoke.spec.ts --project=chromium` exited 0 with 1 skipped because provider configuration is absent.

## Next Phase

Post-RC3-local-hardening work should focus on provider expansion and operator feedback:

1. Run provider-specific real-agent smoke for OpenAI, OpenAI-compatible, and Anthropic / Claude Code.
2. Harden Orchestrator remediation against read-only recovery drift across providers.
3. Keep `/audit` notes aligned with future provider runs if new triage gaps appear; the current real-provider smoke data already validates the existing grouping and filters.
4. The formal v1.0 provider evidence gate is satisfied by the openai-compatible DeepSeek smoke pass on 2026-06-27; browser OAuth support is implemented and does not block the provider gate.

Current OAuth boundary: SSE machine-to-machine OAuth `client_credentials` is implemented for custom MCP servers. SSE browser OAuth Authorization Code + PKCE support is implemented separately and should not be counted as an incomplete `client_credentials` item.

## RC3 / v1.0 Decision

`native-multi-agent-v1-rc3-local-hardening` is recorded from this pass, and the formal v1 provider evidence gate is satisfied by the later openai-compatible smoke pass.

Reason:

- RC2 remains the last provider-expansion-blocked local-use baseline.
- Post-RC2 hardening is complete for External MCP P2 local safety, standalone auditability, readiness tooling, and documentation consistency.
- Provider-specific smoke was attempted through the gated Playwright spec and initially skipped because provider/model/key configuration was absent; it was later rerun successfully with the openai-compatible DeepSeek config from `.env.local`.
- The user explicitly accepted waiving additional provider-specific smoke for this RC3 local-hardening pass.

Next release action:

- Keep this RC3 as the local-hardening baseline record.
- The formal v1.0 provider gate is satisfied by the openai-compatible DeepSeek smoke pass on 2026-06-27.
- If you want broader cross-provider confidence later, run additional OpenAI or Anthropic smoke, but that is no longer a blocker for the v1 gate.
