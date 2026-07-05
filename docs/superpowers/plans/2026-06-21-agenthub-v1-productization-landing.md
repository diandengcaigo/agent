# AgentHub v1 Productization Landing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Turn the completed native multi-agent v1 core into a usable, verifiable, and maintainable product baseline.

**Architecture:** Keep the completed v1 scheduler, handoff, blocker, and task-event core frozen unless real-use validation exposes a defect. Add productization in four independent tracks: real-agent validation, execution observability, permission isolation, and local operations. Each track must produce a reviewed artifact or tested code change before the next broader rollout step.

**Tech Stack:** Next.js 16 App Router, React, Zustand, SQLite via Drizzle/better-sqlite3, Playwright, Vitest, AgentHub adapters for mock/custom/Claude Code/Codex.

## Archive Status

This plan is complete and retained as historical record only. The active state tracker is `docs/superpowers/plans/2026-06-24-agenthub-post-rc2-continuation.md`; use that document for current work, not the historical checklist below.

---

## Current Baseline

- Latest verified commit: `53e499b test(e2e): cover blocker remediation replans`.
- Core v1 implementation status: complete.
- Verified smoke coverage:
  - `native handoff: report_task_status -> editable card -> approve -> downstream task events`
  - `native handoff: pending handoff reject removes card and records source event`
  - `native handoff: low-risk handoff auto dispatches without pending approval card`
  - `native blocker: user_input report records task_blocked without failing task`
  - `native blocker: unrecoverable report records task_blocked then task_failed`
  - `native blocker: missing_capability triggers a replanned remediation task`
  - `native blocker: missing_tool triggers a redispatched remediation task`
- Latest full validation already completed after `53e499b`:
  - `pnpm exec playwright test e2e/native-handoff.spec.ts e2e/native-blocker.spec.ts --project=chromium`
  - `pnpm test`
  - `pnpm typecheck`
  - `pnpm lint`
  - `pnpm build`

## Status Refresh — 2026-06-24

This plan has drifted from the implementation history. Use this section as the current tracker before reading the older checkbox detail below.

- [x] Native Multi-Agent v1 RC2 accepted for local use. DeepSeek-backed custom agents have real-use evidence and the RC2 automated gate passed.
- [x] RC3 local-hardening is recorded with provider-specific smoke waived for this pass because no extra provider credentials are available.
- [x] Provider-specific smoke gate is satisfied for formal v1.0 by the openai-compatible DeepSeek run on 2026-06-27; broader OpenAI / Anthropic provider expansion remains optional follow-up.
- [x] Task event timeline is visible in the conversation execution surface.
- [x] Standalone operator auditability page added at `/audit`, grouped by conversation, agent, and task id.
- [x] Permission matrix and per-agent workspace path allowlist model are implemented in code and documented in `docs/security/agent-permission-isolation.md`.
- [x] External MCP P0 is implemented: `mcp_servers`, `agents.mcpServerIds`, settings-page server management, Agent opt-in UI, and Claude Code / Codex SDK adapter wiring.
- [x] External MCP P1 is implemented: custom adapter MCP client layer, namespaced tool exposure, call routing, and run teardown.
- [x] External MCP P2 safety hardening is partially implemented: custom/Claude `trust='ask'` approval, Codex `trust='always'` stdio narrowing, settings listTools preview, reserved `agenthub` namespace, dangerous command prompts, SSE connection pooling, and SSE OAuth `client_credentials`.
- [x] External MCP P2 remaining: interactive/browser OAuth flow is implemented as SSE Authorization Code + PKCE with a local callback redirect URI, per-server token storage, and SDK-managed refresh handling.
- [x] RC3 local-hardening release record is written with the provider-smoke waiver explicitly documented.
- [x] Formal v1.0 release record gate is satisfied after the openai-compatible DeepSeek smoke pass on 2026-06-27; future provider smoke is optional cross-provider expansion, not a blocker.

> **Historical detail note:** The detailed phase/task checklists below are retained as implementation history and original work instructions. Their unchecked boxes are not the current source of truth and should not be interpreted as active work.

## File Structure

Files likely to be created:

- `docs/validation/native-multi-agent-v1-acceptance.md`
  - Human-readable v1 acceptance record, including exact scenarios, commands, observed results, and known limits.
- `docs/runbooks/local-dev-server.md`
  - Copyable Windows commands for starting, stopping, monitoring, and repairing local AgentHub dev runs.
- `docs/runbooks/real-agent-smoke.md`
  - Manual script for validating Claude Code, Codex, and custom agents against the native multi-agent protocol.
- `e2e/native-real-agent-smoke.spec.ts`
  - Optional gated Playwright smoke for real adapters. It must be skipped unless required API keys and agent ids are configured.

Files likely to be modified:

- `src/components/task-event-card.tsx`
  - Improve event labels and payload summaries for handoff, blockers, replan, redispatch, and final completion.
- `src/components/chat-panel.tsx`
  - Improve task-event grouping and empty/loading states if real-use review shows confusion.
- `src/components/pending-handoff-card.tsx`
  - Improve visible target identity, risk reasons, and editable handoff summary.
- `src/server/handoff-risk.ts`
  - Tighten risk reasons only if real-agent evidence shows misclassification.
- `src/server/agent-runner.ts`
  - Fix only confirmed protocol adherence issues from real adapter runs.
- `src/server/adapters/claude-code-adapter.ts`
  - Fix only confirmed tool/report protocol issues from Claude Code runs.
- `src/server/adapters/codex-adapter.ts`
  - Fix only confirmed tool/report protocol issues from Codex runs.
- `src/server/adapters/custom-agent-adapter.ts`
  - Fix only confirmed tool/report protocol issues from custom adapter runs.
- `README.md`
  - Add v1 native multi-agent usage entrypoint after acceptance is complete.

---

## Phase 1: Repository And Local Runtime Hygiene

### Task 1: Clean Local Runtime State

**Files:**
- Inspect only: `E:\bitdance-agenthub`
- No code files should change.

- [x] **Step 1: Confirm git state**

Run:

```powershell
git status --short
git log -1 --oneline
```

Expected:

```text
53e499b test(e2e): cover blocker remediation replans
```

There should be no tracked file modifications before implementation begins.

- [x] **Step 2: Inspect suspicious local data directories**

Run:

```powershell
Get-ChildItem -Force | Where-Object { $_.Name -like '.agenthub-data*' } | Select-Object Name,FullName,Mode,LastWriteTime
```

Expected:

```text
.agenthub-data
.agenthub-data-e2e
```

If a second directory appears because of a trailing or embedded whitespace name, inspect it before deleting:

```powershell
Get-ChildItem -Force -LiteralPath '.agenthub-data ' -ErrorAction SilentlyContinue
```

- [x] **Step 3: Remove only generated test/runtime leftovers**

Run only after Step 2 confirms the directory is not the real `.agenthub-data`:

```powershell
Remove-Item -LiteralPath '.agenthub-data ' -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath '.agenthub-data-e2e' -Recurse -Force -ErrorAction SilentlyContinue
git status --short
```

Expected: no untracked runtime directories remain, except intentional local `.agenthub-data` if it is ignored.

- [x] **Step 4: Verify SQLite binding for Node**

Run:

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
pnpm sqlite:ensure:node
node -e "require('better-sqlite3'); console.log('better-sqlite3 ok for node abi ' + process.versions.modules)"
```

Expected:

```text
better-sqlite3 ok for node abi 127
```

- [x] **Step 5: Commit only if a tracked hygiene doc is changed**

If this task only deletes ignored local data directories, do not commit. If a `.gitignore` or runbook change is made, commit:

```powershell
git add .gitignore docs/runbooks/local-dev-server.md
git commit -m "docs: document local runtime hygiene"
```

---

## Phase 2: Real Agent Protocol Acceptance

### Task 2: Create Real-Agent Manual Smoke Runbook

**Files:**
- Create: `docs/runbooks/real-agent-smoke.md`
- Modify: `README.md` only after the smoke has passed at least once.

- [x] **Step 1: Create the runbook**

Create `docs/runbooks/real-agent-smoke.md` with this content:

```markdown
# Real Agent Smoke Runbook

## Purpose

Validate that non-mock agents can follow the native AgentHub multi-agent protocol:

- Orchestrator creates a reviewed dispatch plan.
- Source agent reports progress, blockers, or handoff through `report_task_status`.
- User can edit and approve a pending handoff card.
- Target agent receives the downstream task and completes through `report_task_result`.
- The conversation shows durable task events after refresh.

## Preconditions

- `main` contains commit `53e499b` or newer.
- `http://localhost:3000/api/platform` returns 200.
- At least three agents exist in the conversation:
  - Orchestrator with `plan_tasks`.
  - Source agent with read/write tools suitable for the task.
  - Target agent with the capability requested by the handoff.
- Review mode is enabled for high-risk operations.

## Scenario A: Handoff

Prompt:

```text
请用多 Agent 工作流完成一个最小真实交接验证：
1. Orchestrator 先拆成 Source 和 Target 两个任务。
2. Source 只负责读取/分析当前 README 的多 Agent 说明，并通过 report_task_status 把剩余整理工作 @ 给 Target。
3. Target 接手后输出一段最终验收摘要。
要求所有状态都通过 AgentHub 工具上报，不要只在普通文本里描述。
```

Expected:

- A pending dispatch plan appears.
- User approves the plan.
- Source emits `task_started`.
- Source emits `handoff_requested`.
- If high risk, a pending handoff card appears and can be edited.
- User approves the handoff.
- Target emits `task_started`.
- Target emits `result_submitted`, `verification_started`, and `task_completed`.
- Refreshing the page preserves task events.

## Scenario B: Missing Capability

Prompt:

```text
请用多 Agent 工作流验证 missing_capability：
先故意把一个需要“review”能力的任务派给不具备该能力的 Agent。
该 Agent 必须通过 report_task_status 上报 blocked，blockerType 为 missing_capability。
之后 Orchestrator 需要重新规划给具备 review 能力的 Agent，并完成任务。
```

Expected:

- Source emits `task_blocked`.
- The UI shows the blocker summary.
- A remediation plan appears.
- User approves the plan.
- Replacement task emits `task_created`, `task_assigned`, `task_started`, and `task_completed`.

## Scenario C: Missing Tool

Prompt:

```text
请用多 Agent 工作流验证 missing_tool：
先故意把一个需要读取文件的任务派给没有 fs_read 工具的 Agent。
该 Agent 必须通过 report_task_status 上报 blocked，blockerType 为 missing_tool。
之后 Orchestrator 需要重新派发给有 fs_read 工具的 Agent，并完成任务。
```

Expected:

- Source emits `task_blocked`.
- The UI shows the missing tool reason.
- A redispatch remediation plan appears.
- User approves the plan.
- Replacement task completes.

## Evidence To Record

For each scenario, record:

- Date and commit hash.
- Agent ids and adapter names.
- Prompt used.
- Whether a pending plan appeared.
- Whether a pending handoff card appeared.
- Final task event sequence.
- Any protocol drift where the agent wrote prose instead of calling tools.
```

- [x] **Step 2: Commit the runbook**

Run:

```powershell
git add docs/runbooks/real-agent-smoke.md
git commit -m "docs: add real agent multi-agent smoke runbook"
```

Expected: one docs commit.

### Task 3: Execute Real-Agent Smoke And Record Acceptance

**Files:**
- Create: `docs/validation/native-multi-agent-v1-acceptance.md`
- Create: `e2e/native-real-provider-smoke.spec.ts`
- Inspect: `src/server/adapters/claude-code-adapter.ts`
- Inspect: `src/server/adapters/codex-adapter.ts`
- Inspect: `src/server/adapters/custom-agent-adapter.ts`

- [x] **Step 1: Start dev server with visible logs**

Run:

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
$env:AGENTHUB_DATA_DIR="E:\bitdance-agenthub\.agenthub-data"
pnpm dev
```

Expected:

```text
Local: http://localhost:3000
Ready
```

- [x] **Step 2: Run Scenario A manually**

Use `docs/runbooks/real-agent-smoke.md` Scenario A in the browser.

Record the task event sequence by opening:

```text
http://localhost:3000/api/conversations/<conversationId>/task-events
```

Expected event names include:

```text
task_created
task_assigned
task_started
handoff_requested
handoff_pending_approval
handoff_approved
handoff_dispatched
result_submitted
verification_started
task_completed
```

- [x] **Step 3: Run Scenario B manually**

Use Scenario B from the runbook.

Expected event names include:

```text
task_blocked
task_created
task_assigned
task_started
task_completed
```

The replacement task id must differ from the original blocked task id.

- [x] **Step 4: Run Scenario C manually**

Use Scenario C from the runbook.

Expected event names include:

```text
task_blocked
task_created
task_assigned
task_started
task_completed
```

The replacement task must be assigned to an agent with the required tool.

- [x] **Step 4.5: Add gated provider-specific smoke harness**

Implemented `e2e/native-real-provider-smoke.spec.ts`.

Behavior:

- Skips by default when provider credentials are not explicitly configured.
- Supports `AGENTHUB_REAL_SMOKE_PROVIDER=openai`, `openai-compatible`, or `anthropic`.
- Patches built-in agents inside the isolated Playwright E2E database only.
- Verifies `handoff_requested`, `result_submitted`, `verification_started`, and `task_completed`.

Validation already run without provider credentials:

```powershell
pnpm exec playwright test e2e/native-real-provider-smoke.spec.ts --project=chromium
```

Expected: `1 skipped`.

- [x] **Step 4.6: Add validation cleanup tooling**

Implemented:

- `src/server/validation-cleanup.ts`
- `src/server/validation-cleanup-cli.ts`
- `src/server/validation-cleanup.test.ts`
- `pnpm validation:cleanup`

Cleanup is dry-run by default and only applies with `--apply`. It matches known real-smoke conversation title prefixes, removes sandbox workspace directories, removes local deployment directories referenced by smoke messages, and deletes only unreferenced non-builtin smoke agents.

Validation already run:

```powershell
vitest run src/server/validation-cleanup.test.ts
tsc --noEmit
```

- [x] **Step 5: Create the acceptance record**

Create `docs/validation/native-multi-agent-v1-acceptance.md` with this structure:

```markdown
# Native Multi-Agent v1 Acceptance Record

## Baseline

- Date:
- Commit:
- Browser:
- Dev server command:
- SQLite runtime:

## Scenario A: Handoff

- Conversation id:
- Agents:
- Result:
- Event sequence:
- UI observations:
- Defects:

## Scenario B: Missing Capability

- Conversation id:
- Agents:
- Result:
- Event sequence:
- UI observations:
- Defects:

## Scenario C: Missing Tool

- Conversation id:
- Agents:
- Result:
- Event sequence:
- UI observations:
- Defects:

## Decision

- [x] Accepted for v1 local use.
- [x] Requires fixes before v1 local use.
```

Fill every blank with real observed values. Do not leave placeholder text in the committed file.

- [x] **Step 6: Commit the acceptance record**

Run:

```powershell
git add docs/validation/native-multi-agent-v1-acceptance.md
git commit -m "docs: record native multi-agent v1 acceptance"
```

Expected: one acceptance commit.

---

## Phase 3: Execution UI Explainability

### Task 4: Improve Task Event Cards

**Files:**
- Modify: `src/components/task-event-card.tsx`
- Modify: `src/components/chat-panel.tsx`
- Create: `src/components/task-event-audit.ts`
- Test: `src/components/task-event-audit.test.ts`
- E2E: `e2e/native-handoff.spec.ts`
- E2E: `e2e/native-blocker.spec.ts`

- [x] **Step 1: Inspect current card output**

Run:

```powershell
Get-Content src/components/task-event-card.tsx
```

Identify how these event types are rendered:

```text
handoff_requested
handoff_pending_approval
handoff_approved
handoff_dispatched
task_blocked
task_failed
result_submitted
verification_started
task_completed
```

- [x] **Step 2: Add user-facing labels**

Update `src/components/task-event-card.tsx` so these mappings are visible:

```ts
const TASK_EVENT_LABELS: Record<TaskEvent['type'], string> = {
  task_created: 'Task created',
  task_assigned: 'Assigned',
  task_started: 'Started',
  progress_reported: 'Progress',
  task_blocked: 'Blocked',
  handoff_requested: 'Handoff requested',
  handoff_pending_approval: 'Handoff approval needed',
  handoff_approved: 'Handoff approved',
  handoff_rejected: 'Handoff rejected',
  handoff_dispatched: 'Handoff dispatched',
  result_submitted: 'Result submitted',
  verification_started: 'Verification started',
  task_completed: 'Completed',
  task_failed: 'Failed',
}
```

If the exact union differs, use the union from `src/shared/types.ts` and keep every event type covered.

- [x] **Step 3: Add concise payload summaries**

The card should show:

- `task_blocked`: blocker summary and blocker type.
- `handoff_requested`: source summary and target agent id/name.
- `handoff_approved`: resolved target agent id/name and approval source.
- `handoff_dispatched`: dispatched task id.
- `task_failed`: failure reason.
- `task_completed`: completion summary when present.

Do not parse agent prose. Use `event.payload`.

- [x] **Step 4: Run targeted validation**

Run:

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
pnpm exec playwright test e2e/native-handoff.spec.ts e2e/native-blocker.spec.ts --project=chromium
pnpm typecheck
pnpm lint
```

Expected: all commands PASS.

- [x] **Step 5: Commit UI explainability**

Run:

```powershell
git add src/components/task-event-card.tsx src/stores/app-store.test.ts e2e/native-handoff.spec.ts e2e/native-blocker.spec.ts
git commit -m "feat(ui): clarify native task event timeline"
```

Expected: one UI commit.

### Task 5: Improve Pending Handoff Card Review Context

**Files:**
- Modify: `src/components/pending-handoff-card.tsx`
- Modify: `e2e/native-handoff.spec.ts`

- [x] **Step 1: Inspect current handoff card**

Run:

```powershell
Get-Content src/components/pending-handoff-card.tsx
```

Confirm the card shows:

- source agent
- resolved target agent
- risk level
- completed work
- pending work
- acceptance criteria
- instructions

- [x] **Step 2: Add risk reasons and target identity**

Update the card so the review header shows:

```text
From: <source agent name>
To: <current selected target agent name>
Risk: <level>
Reason: <top risk reason>
```

Use agent ids as fallback when names are unavailable.

- [x] **Step 3: Keep editable fields unchanged**

Do not change the persisted handoff payload shape in this task. Only improve visible context.

- [x] **Step 4: Add E2E assertions**

In `e2e/native-handoff.spec.ts`, extend the approval test to assert the card contains:

```text
E2E Source
E2E Target
```

Also assert the target selector still persists the selected target before approve.

- [x] **Step 5: Run validation**

Run:

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
pnpm exec playwright test e2e/native-handoff.spec.ts --project=chromium
pnpm typecheck
pnpm lint
```

Expected: all commands PASS.

- [x] **Step 6: Commit handoff card improvement**

Run:

```powershell
git add src/components/pending-handoff-card.tsx e2e/native-handoff.spec.ts
git commit -m "feat(ui): improve handoff review context"
```

Expected: one UI commit.

---

## Phase 4: Permission And Isolation Hardening

### Task 6: Document Permission Isolation Matrix

**Files:**
- Create: `docs/security/agent-permission-isolation.md`
- Inspect: `src/shared/agent-builder-config.ts`
- Inspect: `src/server/tools/registry.ts`
- Inspect: `src/server/handoff-risk.ts`

- [x] **Step 1: Create the isolation document**

Create `docs/security/agent-permission-isolation.md`:

```markdown
# Agent Permission Isolation

## Current v1 Boundaries

- Agent identity is stored by `agentId`.
- Handoff display may use agent names, but persisted routing uses ids.
- Custom agents use configured `toolNames`.
- SDK adapters use their own runtime tool sets and AgentHub filters where applicable.
- High-risk handoff actions require approval when risk classification demands it.
- Task events provide an audit stream for scheduler-owned transitions.

## Tool Classes

| Class | Examples | Default Risk |
| --- | --- | --- |
| Read | `fs_read`, `fs_list`, `read_artifact`, `read_attachment` | low |
| Write | `fs_write`, `write_artifact` | medium |
| Execute | `bash` | high when broad or destructive |
| Publish | `deploy_workspace`, external publish actions | high |
| Orchestrate | `plan_tasks`, `report_task_status`, `report_task_result` | role-specific |

## v1 Rules

- Only Orchestrator should receive `plan_tasks`.
- Child tasks that participate in native scheduler tracking must receive reporting tools.
- Agents should not receive write/publish tools unless their role requires them.
- Handoffs requesting unknown tools, permissions, or actions must be medium or high risk.
- Handoffs requesting deploy, migration, broad rewrite, or external publish must require approval.

## Known Limits

- Per-directory filesystem boundaries are not enforced as a first-class policy object yet.
- SDK adapter tool surfaces are filtered differently from custom tool registry entries.
- Long-running cross-conversation handoff is outside v1.
- Full audit dashboard is outside v1.

## Next Hardening Candidates

- Add a permission matrix to agent creation.
- Add workspace path allowlists per agent.
- Add policy tests for SDK adapter tool filtering.
- Add an audit view grouped by conversation, task, and agent id.
```

- [x] **Step 2: Verify the document against code**

Run:

```powershell
rg -n "plan_tasks|report_task_status|toolNames|permission|requestedPermissions|requestedActions" src/shared src/server -S
```

Expected: every rule in the document can be traced to an existing type, tool registry, risk classifier, or adapter filter.

- [x] **Step 3: Commit the isolation document**

Run:

```powershell
git add docs/security/agent-permission-isolation.md
git commit -m "docs: define v1 agent permission isolation matrix"
```

Expected: one docs commit.

### Task 7: Add Policy Regression Tests For Handoff Risk

**Files:**
- Modify: `src/server/handoff-risk.test.ts`
- Modify only if needed: `src/server/handoff-risk.ts`
- Modify: `src/server/adapters/claude-code-adapter.ts`
- Create: `src/server/adapters/claude-code-adapter.test.ts`

- [x] **Step 1: Add tests for hard-risk actions**

Add cases covering:

```text
requestedActions: ['database_migration']
requestedActions: ['external_publish']
requestedTools: ['bash']
requestedPermissions: ['workspace_write']
unknown registry values
handoffDepth at max
duplicate handoff
```

- [x] **Step 2: Run tests and inspect failures**

Run:

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
pnpm exec vitest run src/server/handoff-risk.test.ts
```

Expected: new policy expectations PASS. If a test fails because the existing policy is weaker than intended, update `src/server/handoff-risk.ts` with the smallest deterministic rule.

- [x] **Step 3: Run broader validation**

Run:

```powershell
pnpm exec vitest run src/server/handoff-risk.test.ts src/server/native-handoff-flow.test.ts src/server/agent-runner-handoff.test.ts
pnpm typecheck
pnpm lint
```

Expected: all commands PASS.

- [x] **Step 4: Commit policy hardening**

Run:

```powershell
git add src/server/handoff-risk.ts src/server/handoff-risk.test.ts
git commit -m "test(orchestrator): harden handoff risk policy coverage"
```

Expected: one focused test or policy commit.

- [x] **Step 5: Harden Claude SDK AgentHub MCP tool filtering**

Implemented `src/server/adapters/claude-code-adapter.test.ts` and updated `filterAgentHubMcpToolsForRun()` so normal Claude SDK execution only exposes AgentHub MCP tools explicitly present in the current run `toolNames`. The Orchestrator plan stage remains restricted to planning-safe tools.

Validation already run:

```powershell
vitest run src/server/adapters/claude-code-adapter.test.ts
tsc --noEmit
eslint src/server/adapters/claude-code-adapter.ts src/server/adapters/claude-code-adapter.test.ts
```

- [x] **Step 6: Add per-agent workspace path allowlist model and policy tests**

Implemented:

- `agents.workspace_path_allowlist` with bootstrap migration defaulting to `[]`.
- `workspacePathAllowlist` create/update API support.
- Workspace allowlist policy helpers in `src/server/workspace-utils.ts`.
- Allowlist-aware fs read/write/list helpers and agent tool execution.
- Claude SDK permission bridge enforcement for built-in Read/Write/Edit/NotebookEdit paths.

Policy semantics:

- `[]` means existing full effective workspace behavior.
- Non-empty entries restrict access to those workspace-relative paths and descendants.
- Entries escaping the workspace are ignored; explicitly configured allowlists with no valid entries deny access.

Validation already run:

```powershell
vitest run src/server/fs-service.test.ts src/server/workspace-utils.test.ts src/db/bootstrap.test.ts src/server/adapters/claude-code-adapter.test.ts
tsc --noEmit
```

- [x] **Step 7: Add workspace allowlist UI configuration**

Implemented:

- `src/shared/workspace-path-allowlist.ts` plus parser tests.
- Agent create/edit dialog path range textarea.
- `CreateAgentBody` / `UpdateAgentBody` type support for `workspacePathAllowlist`.

UI semantics:

- Empty textarea submits `[]` and keeps full effective workspace access.
- One path per line or comma-separated entries are accepted.
- Existing agents load their saved allowlist into the edit dialog.

Validation already run:

```powershell
vitest run src/shared/workspace-path-allowlist.test.ts
tsc --noEmit
eslint src/components/create-agent-dialog.tsx src/lib/api.ts src/shared/workspace-path-allowlist.ts src/shared/workspace-path-allowlist.test.ts
```

- [x] **Step 7.5: Surface allowlist scope in Agent details**

Implemented:

- `describeWorkspacePathAllowlist()` for stable visible summaries.
- Agent detail popovers show `Full workspace` or `Limited to N paths`.
- The Agents page uses the same detail popover as conversation participants.

Validation already run:

```powershell
vitest run src/shared/workspace-path-allowlist.test.ts
tsc --noEmit
eslint src/components/agent-info-popover.tsx src/components/agent-library.tsx src/shared/workspace-path-allowlist.ts src/shared/workspace-path-allowlist.test.ts
```

---

## Phase 5: Local Operations And Release Readiness

### Task 8: Add Local Dev Server Runbook

**Files:**
- Create: `docs/runbooks/local-dev-server.md`
- Modify: `README.md`

- [x] **Step 1: Create the runbook**

Create `docs/runbooks/local-dev-server.md`:

```markdown
# Local Dev Server Runbook

## Start

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
$env:AGENTHUB_DATA_DIR="E:\bitdance-agenthub\.agenthub-data"
pnpm dev
```

Open:

```text
http://localhost:3000/
```

Health check:

```powershell
Invoke-WebRequest -UseBasicParsing http://localhost:3000/api/platform -TimeoutSec 5
```

Expected:

```text
200 {"platform":"windows"}
```

## Stop

Find the process:

```powershell
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*bitdance-agenthub*' -or $_.CommandLine -like '*next dev*' } | Select-Object ProcessId,Name,CommandLine
```

Stop only the AgentHub dev server processes:

```powershell
Stop-Process -Id <processId> -Force
```

## Repair SQLite Binding

After `pnpm build`, restore Node binding:

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
pnpm sqlite:ensure:node
node -e "require('better-sqlite3'); console.log('better-sqlite3 ok for node abi ' + process.versions.modules)"
```

## Validation Commands

```powershell
pnpm exec playwright test e2e/native-handoff.spec.ts e2e/native-blocker.spec.ts --project=chromium
pnpm test
pnpm typecheck
pnpm lint
pnpm build
pnpm sqlite:ensure:node
```
```

- [x] **Step 2: Link from README**

Add a short link under README development or multi-agent sections:

```markdown
- Local development and validation runbook: `docs/runbooks/local-dev-server.md`
```

- [x] **Step 3: Commit the runbook**

Run:

```powershell
git add docs/runbooks/local-dev-server.md README.md
git commit -m "docs: add local dev server runbook"
```

Expected: one docs commit.

Current state:

- `docs/runbooks/local-dev-server.md` exists and includes start, hidden start, stop, SQLite ABI repair, validation, and cleanup commands.
- `README.md` links to the local development runbook from the Native Multi-Agent v1 runbooks list and Quick Start section.
- Link sanity check passed:

```powershell
rg -n "Native Multi-Agent v1|real-agent-smoke|native-multi-agent-v1-acceptance|local-dev-server" README.md docs -S
```

### Task 9: Add v1 README Usage Section

**Files:**
- Modify: `README.md`
- Reference: `docs/runbooks/real-agent-smoke.md`
- Reference: `docs/validation/native-multi-agent-v1-acceptance.md`

- [x] **Step 1: Add native multi-agent v1 section**

Add a concise section:

```markdown
## Native Multi-Agent v1

AgentHub supports a native multi-agent workflow:

1. Orchestrator creates a dispatch plan.
2. User reviews and approves the plan.
3. Child agents execute assigned tasks.
4. Agents report progress, blockers, or handoff requests through structured tools.
5. High-risk handoffs create editable approval cards.
6. Approved handoffs become downstream tasks.
7. Durable task events provide the execution timeline.

Validated flows:

- editable handoff approve/reject
- low-risk handoff auto dispatch
- `user_input` blocker
- `unrecoverable` blocker
- `missing_capability -> replan`
- `missing_tool -> redispatch`

See:

- `docs/runbooks/real-agent-smoke.md`
- `docs/validation/native-multi-agent-v1-acceptance.md`
```

- [x] **Step 2: Run markdown/link sanity check**

Run:

```powershell
rg -n "Native Multi-Agent v1|real-agent-smoke|native-multi-agent-v1-acceptance" README.md docs -S
```

Expected: README links resolve to existing files.

- [x] **Step 3: Commit README update**

Run:

```powershell
git add README.md
git commit -m "docs: document native multi-agent v1 usage"
```

Expected: one docs commit.

Current state:

- `README.md` contains the Native Multi-Agent v1 section.
- `docs/runbooks/real-agent-smoke.md`, `docs/runbooks/local-dev-server.md`, and `docs/validation/native-multi-agent-v1-acceptance.md` all resolve.
- Link sanity check passed:

```powershell
rg -n "Native Multi-Agent v1|real-agent-smoke|native-multi-agent-v1-acceptance|local-dev-server" README.md docs -S
```

---

## Phase 6: Final Gate

### Task 10: Run Release Gate And Tag Candidate

**Files:**
- No source files should change in this task.

- [x] **Step 1: Run full validation**

Run sequentially, not in parallel, because `pnpm build` switches SQLite native bindings:

```powershell
$env:PATH="E:\hermes\node;C:\Users\luo13\.cache\codex-runtimes\codex-primary-runtime\dependencies\bin;$env:PATH"
$env:AGENTHUB_E2E_BROWSER_CHANNEL="chrome"
pnpm exec playwright test e2e/native-handoff.spec.ts e2e/native-blocker.spec.ts --project=chromium
pnpm test
pnpm typecheck
pnpm lint
pnpm build
pnpm sqlite:ensure:node
```

Expected:

```text
7 Playwright tests passed
36 Vitest files passed
typecheck passed
lint passed
build passed
better-sqlite3 restored for Node
```

Final gate result:

```text
Playwright native handoff/blocker: 7 passed
Vitest: 41 files passed, 277 passed, 1 skipped
Typecheck: passed
Lint: passed
Build: passed
better-sqlite3 restored for Node
```

Note: the first Playwright gate run exposed stale E2E selectors after the task event audit timeline was added. The selectors were updated to target current UI text and the pending handoff card specifically, then the full gate sequence passed.

- [x] **Step 2: Confirm clean working tree**

Run:

```powershell
git status --short
```

Expected: no output.

- [x] **Step 3: Create release branch or tag candidate**

If this is ready for review:

```powershell
git checkout -b release/native-multi-agent-v1
git push origin release/native-multi-agent-v1
```

If the team wants a tag instead:

```powershell
git tag native-multi-agent-v1-rc1
git push origin native-multi-agent-v1-rc1
```

Use only one of the two options.

Selected option: tag candidate.

```text
native-multi-agent-v1-rc2
```

---

## Recommended Execution Order

1. Task 1: clean local runtime state.
2. Task 2: create real-agent smoke runbook.
3. Task 3: execute real-agent acceptance.
4. Task 4 and Task 5: improve UI explainability if acceptance shows confusion.
5. Task 6 and Task 7: document and test isolation policy.
6. Task 8 and Task 9: local operations and README usage.
7. Task 10: final release gate.

## Subagent Split Recommendation

Use subagents only after Task 1 is complete:

- Agent A: Task 2 and Task 3 acceptance documentation.
- Agent B: Task 4 and Task 5 UI explainability.
- Agent C: Task 6 and Task 7 permission/isolation hardening.
- Main agent: Task 8, Task 9, Task 10, final review, commits, and push.

Do not run UI E2E, build, and SQLite ABI repair in parallel.

## Self-Review Checklist

- [x] The plan does not reopen v1 architecture design.
- [x] The plan separates validation, UI, policy, and operations.
- [x] Every task has exact files and commands.
- [x] Every command has an expected result.
- [x] Real-agent validation is required before claiming product readiness.
- [x] SQLite ABI switching is handled sequentially.
- [x] Subagent use is deferred until after local runtime cleanup.

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-06-21-agenthub-v1-productization-landing.md`. Two execution options:

1. Subagent-Driven (recommended after Task 1) - dispatch a fresh subagent per independent track, review between tracks, fast iteration.
2. Inline Execution - execute tasks in this session with checkpoints after Task 1, Task 3, Task 7, and Task 10.

Recommended next move: execute Task 1 inline, then decide whether to split Tasks 2-7 across subagents.

