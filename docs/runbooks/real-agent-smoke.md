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
