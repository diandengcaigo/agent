# Native Multi-Agent v1 Release Summary

## Release Candidate

- Candidate: `native-multi-agent-v1-rc1`
- Baseline commit: `7c693a2 fix(orchestrator): resolve handoff mentions with agent ids`
- Date: 2026-06-21
- Runtime: local Windows dev server at `http://localhost:3000/`
- Health check: `GET /api/platform -> 200 {"platform":"windows"}`

## Decision

Native Multi-Agent v1 is accepted as a local-use release candidate.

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

Real-agent conversations:

- Handoff: `conv_oMF1VeaXzgGQ`
- Missing capability remediation: `conv_Tx9vxDlYXqQR`
- Missing tool remediation: `conv_s0C7zT0EHhqq`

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

## Fixes From Real Validation

Real validation found a target-resolution defect:

- Input: `@Reviewer (ag_reviewer)`
- Previous behavior: rejected as an unknown target.
- Fixed behavior: `resolveAgentTarget()` now recognizes parenthesized agent ids and resolves to `ag_reviewer`.

Real validation also found an operations issue:

- `.agenthub-data/**` runtime files were included in ESLint after real use generated deployment/workspace JS files.
- Fixed behavior: `.agenthub-data/**` and `.agenthub-data-e2e/**` are globally ignored by ESLint.

## Known Limits

- Scenario C required prompt constraints to keep the remediation task as `taskKind=analysis`. A first attempt allowed Orchestrator to add project/build completion gates to a read-only inspection task, causing task failure. This is accepted for rc1 as a prompt robustness risk, not a broken v1 core loop.
- Temporary validation agent `ag_xkQNRn8hUMai` remains in the local database because Scenario C conversation history references it. Delete it only after the team no longer needs to inspect that evidence.
- Full release readiness for other provider adapters still requires separate smoke runs for Claude Code, Codex, and OpenAI-compatible providers.
- Per-agent path allowlists and a dedicated audit dashboard remain post-v1 hardening work.

## Verification Commands

Last verification after the real-validation fix:

```powershell
pnpm exec vitest run src/server/agent-runner-handoff.test.ts src/server/native-handoff-flow.test.ts src/server/handoff-risk.test.ts
pnpm test
pnpm typecheck
pnpm lint
pnpm build
pnpm sqlite:ensure:node
```

Observed results:

- Targeted Vitest: 3 files, 28 tests passed.
- Full Vitest: 36 files passed, 252 tests passed, 1 skipped.
- Typecheck: passed.
- Lint: passed.
- Build: passed after stopping the dev server so Electron SQLite ABI rebuild could replace the native binding.
- Node SQLite ABI restored: `better-sqlite3 ok for node abi 127`.

## Next Phase

Post-rc1 work should focus on hardening, not expanding the core protocol:

- Make Orchestrator reliably infer analysis-only remediation and avoid project/build gates for read-only recovery tasks.
- Add visible permission matrix controls in agent settings.
- Add a richer task-event audit/timeline view.
- Add provider-specific real-agent smoke runs.
- Add cleanup tooling for validation agents and conversations.
