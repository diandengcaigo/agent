# Native Multi-Agent v1 Acceptance Record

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
- [ ] Requires model provider configuration before real-agent v1 local acceptance.

## Next Action

Keep the temporary no-read validation agent `ag_xkQNRn8hUMai` available while reviewing this acceptance record. It can be deleted after the team no longer needs to inspect the Scenario C conversation history.
