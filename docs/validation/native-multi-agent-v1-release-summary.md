# Native Multi-Agent v1 Release Summary

## Release Candidate

- Candidate: `native-multi-agent-v1-rc2`
- Baseline commit: `811fd39 docs: record native v1 final gate`
- Date: 2026-06-23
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

Real-agent DeepSeek conversations:

- Handoff: `conv_oMF1VeaXzgGQ`
- Missing capability remediation: `conv_Tx9vxDlYXqQR`
- Missing tool remediation: `conv_s0C7zT0EHhqq`

RC2 automated release gate:

- Playwright native handoff/blocker: 7 passed
- Vitest: 41 files passed, 277 passed, 1 skipped
- Typecheck: passed
- Lint: passed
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

## Remaining Risks

- Provider coverage is still incomplete. DeepSeek-backed custom agents have real-use evidence; OpenAI, OpenAI-compatible endpoints, and Anthropic / Claude Code still need provider-specific smoke runs.
- Scenario C originally required prompt constraints to keep the remediation task as `taskKind=analysis`. Tests now cover read-only remediation downgrade behavior, but provider-specific prompting may still expose drift.
- Per-agent audit is visible in task timelines and agent details, but there is not yet a dedicated standalone audit page grouped by conversation, task, and agent id.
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
- Full Vitest: 41 files passed, 277 tests passed, 1 skipped.
- Typecheck: passed.
- Lint: passed.
- Build: passed.
- Node SQLite ABI restored after build.

## Next Phase

Post-RC2 work should focus on provider expansion and operator-grade auditability:

1. Run provider-specific real-agent smoke for OpenAI, OpenAI-compatible, and Anthropic / Claude Code.
2. Harden Orchestrator remediation against read-only recovery drift across providers.
3. Add a dedicated standalone audit page grouped by conversation, task, and agent id if timeline summaries are not enough for operators.
4. Decide between `native-multi-agent-v1-rc3` and a formal v1.0 release record after provider smoke results are known.

## RC3 / v1.0 Decision

No new release candidate is created from this pass.

Reason:

- RC2 remains the latest tagged release candidate.
- Post-RC2 hardening and documentation updates are on `main`.
- Provider-specific smoke did not run because OpenAI, OpenAI-compatible, and Anthropic / Claude Code credentials are not configured in the current environment.

Next release action:

- Configure at least one additional provider and run `e2e/native-real-provider-smoke.spec.ts`.
- If provider smoke passes without adapter fixes, tag `native-multi-agent-v1-rc3`.
- If provider smoke exposes adapter or prompt drift, fix it first, rerun the final gate, then tag RC3.
