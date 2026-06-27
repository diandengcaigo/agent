# AgentHub Post-RC2 Continuation Plan

> Current owner: Codex. Keep AgentHub as the primary product surface; do not reintroduce Feishu/Hermes runtime entrypoints.

## Goal

Move AgentHub from the accepted `native-multi-agent-v1-rc2` local-use baseline to an RC3 local-hardening record while keeping formal v1.0 gated on future provider evidence.

Post-RC3, AgentHub 2.0 work has started. The current operating goal is to stabilize that 2.0 surface without weakening the v1 release boundary: 2.0 may continue behind local validation, but formal Native Multi-Agent v1.0 still requires provider smoke evidence.

## Current Baseline

- Native Multi-Agent v1 RC2 is accepted for local use with DeepSeek-backed custom-agent evidence.
- External MCP P0/P1 is complete: global server config, Agent opt-in, Claude Code / Codex adapter wiring, custom adapter MCP client, UI, specs, and tests.
- Standalone task-event audit page exists at `/audit`.
- Provider-specific real-agent smoke is waived for the RC3 local-hardening record because no OpenAI / OpenAI-compatible / Anthropic credentials are available in the current environment.
- AgentHub 2.0 backend work is in progress: Skill, Project Memory, Retro, Cron/Webhook, Review Cycle, Profile, and Notification services/API have landed and require stabilization across schema/bootstrap/tests/UI/docs.
- Working tree also contains a pre-existing local `next.config.ts` change for `allowedDevOrigins`; do not revert it.

## Execution Rule

Default to single-threaded work while touching shared product surfaces. Start multi-agent only when two independent branches can progress without editing the same files, for example:

- one branch validates provider-specific smoke with configured credentials;
- another branch implements MCP approval gates or connection preview internals;
- another branch iterates audit UI based on captured real-provider task-event data.

## Track A — Provider Smoke And Release Decision

- [x] Add a provider-smoke readiness command that checks `AGENTHUB_REAL_SMOKE_*`, provider fallback env vars, and app settings without printing secrets.
- [x] Link the readiness command from the real-agent smoke runbook.
- [x] Attempt gated provider smoke and record the skip caused by missing provider/model/key configuration.
- [x] Record `native-multi-agent-v1-rc3-local-hardening` with provider smoke waived for this pass.
- [ ] When credentials are configured, run `e2e/native-real-provider-smoke.spec.ts` before formal v1.0.
- [ ] If smoke exposes adapter or prompt drift, fix and rerun targeted/final gates before formal v1.0.

## Track B — External MCP After P0

- [x] P0: `mcp_servers`, `agents.mcpServerIds`, settings UI, Agent opt-in, Claude Code / Codex wiring.
- [x] Add stricter MCP config validation helpers and tests for invalid transport states.
- [x] P1: implement custom adapter MCP client layer with per-run connect/listTools/callTool/teardown.
- [x] P2 partial: implement custom adapter per-tool-per-conversation approval gate for `trust='ask'`.
- [x] Add optional connection/listTools preview in settings after a safe transport abstraction exists.
- [x] Extend/verify SDK adapter external MCP permission behavior: Claude Code uses `trust='ask'` approval; Codex only exposes `trust='always'` stdio servers.
- [x] Reserve the `agenthub` MCP namespace so external servers cannot override the internal AgentHub bridge.
- [x] P2: add dangerous command prompts for risky stdio registrations.
- [x] P2: add bounded SSE connection pooling for custom adapter MCP sessions; stdio remains per-run.
- [x] P2: add SSE OAuth `client_credentials` support for custom adapter MCP servers.
- [ ] P2 remaining: interactive/browser OAuth flow is deferred until a target provider, redirect URI, token storage, and refresh policy are selected.

## Track C — Operator Auditability

- [x] Add `/audit` standalone task-event view grouped by conversation, agent, and task.
- [x] Add filter controls for conversation, agent, task id, and event type.
- [x] Add operator notes to `docs/validation/native-multi-agent-v1-release-summary.md` for the current provider-smoke waiver.
- [x] Revisit operator notes against the current real-provider smoke data already present in the local DB; no audit grouping or filter changes were needed in this pass.

## Track D — Documentation And Release Hygiene

- [x] Refresh productization plan status to avoid stale checkbox drift.
- [x] Keep `README.md`, `OVERVIEW.md`, and relevant specs synchronized after each shipped increment.
- [x] Keep validation counts as measured snapshots, not durable facts.

## Track E — AgentHub 2.0 Stabilization

- [x] Restore TypeScript compile health after Phase 1-5 backend commits.
- [x] Add Phase 1 tables (`agent_skills`, `project_memories`, `session_retros`) to Drizzle schema exports.
- [x] Add 2.0 tables and built-in skill seeding to startup bootstrap for fresh packaged databases.
- [x] Add/keep focused tests for Skill rendering, Project Memory rendering, Cron parsing, Webhook signatures, and bootstrap-created 2.0 tables.
- [x] Expose practical UI entry points for Automation, Profiles, Notifications, Review Cycles, Skills, and Project Memory.
- [x] Re-run `pnpm typecheck` and `pnpm test`; fix regressions before claiming 2.0 stabilization.
- [x] Add E2E coverage for the highest-risk 2.0 workflow after UI routes settle.

## Track F — v2.1 Ecosystem Productization

- [x] A1/A2/A3/A4 are tracked as code-complete in current roadmap/PRD state; do not treat stale roadmap text as open work.
- [x] B1 ETF analyst is code-complete with `etf_lab`, `ag_etf_analyst`, and built-in Skill.
- [x] B2 FDS engineer is code-complete with `fds_sim`, `ag_fds_engineer`, and `sk_fds_simulation`.
- [x] Expose `fds_sim` through the custom-agent tool picker shared config.
- [x] Sync README, OVERVIEW, specs, roadmap, PRDs, OpenSpec task checklists, and validation notes.

## Next Immediate Step

RC3 local-hardening is recorded. AgentHub 2.0 stabilization and v2.1 ETF/FDS productization are now code-complete locally; keep schema/bootstrap/test/UI/doc sync green while running release gates.

Provider smoke is ready to run once `AGENTHUB_REAL_SMOKE_PROVIDER`, `AGENTHUB_REAL_SMOKE_MODEL`, and a provider key are configured; the gated Playwright smoke currently skips without those values. The current real-provider smoke data already validates the `/audit` grouping and filters, so only future provider additions should revisit the operator notes. Until credentials are available, keep interactive/browser OAuth explicitly deferred and treat provider coverage as a v1.0 follow-up gate.

Provider readiness rerun on 2026-06-26 after Node SQLite ABI restoration still reports automated smoke ready = no because provider/model are not configured. If the future smoke exposes adapter or prompt drift, fix the drift first, then rerun targeted/final gates.

Current external blocker:

- `AGENTHUB_REAL_SMOKE_PROVIDER=openai|openai-compatible|anthropic`
- `AGENTHUB_REAL_SMOKE_MODEL=<provider model id>`
- provider key via `AGENTHUB_REAL_SMOKE_API_KEY` or the provider-specific fallback env var

Once those are present, run:

```powershell
pnpm validation:provider-smoke:check
pnpm exec playwright test e2e/native-real-provider-smoke.spec.ts --project=chromium
```

Interactive/browser OAuth flow is not part of the RC3 gate unless a concrete target provider and token storage/refresh policy are selected first. SSE machine-to-machine OAuth `client_credentials` is implemented.
