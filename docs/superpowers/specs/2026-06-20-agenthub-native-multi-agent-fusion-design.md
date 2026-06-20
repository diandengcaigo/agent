# AgentHub Native Multi-Agent Fusion Design

## Context

AgentHub will remain the only product shell and runtime entrypoint. The previous Feishu multi-agent project is no longer a Feishu integration target; its useful ideas should be absorbed as AgentHub-native multi-agent behavior.

This design intentionally removes the Feishu runtime path:

- No Feishu group message entrypoint.
- No Feishu App ID, App Secret, bot permission, event subscription, or Gateway readiness flow.
- No Hermes Gateway or WSL Hermes command bridge as the main path.
- No long-term `.exchange` JSONL state center.

The reusable ideas are:

- Deterministic routing and smoke-test thinking.
- Explicit task status reports.
- Structured handoff from one agent to another.
- Handoff risk classification.
- Dependency and downstream-unblock semantics.

## Goal

Build a native AgentHub multi-agent workflow where Orchestrator is the control plane, the group chat is the observable execution layer, and structured task status reports are the contract between agents and the scheduler.

The intended user experience combines three modes:

- Project manager mode: the user primarily talks to Orchestrator.
- Group chat mode: the user can see agents receive, run, complete, block, and hand off work.
- Hybrid mode: execution details are collapsed by default and expandable when the user wants to inspect the collaboration.

## Non-Goals

- Do not preserve Feishu as a supported runtime in this fusion phase.
- Do not migrate Python `agent-router` as a live dependency.
- Do not introduce a second scheduler beside AgentHub Orchestrator.
- Do not store task state in `.exchange`.
- Do not rely on plain-text status messages as the primary contract.

## Recommended Approach

Implement the fusion as AgentHub-native TypeScript capabilities, using existing AgentHub primitives where possible:

- Add `report_task_status` for progress, blocked, and handoff-request reports while preserving `report_task_result` as the final result-submission tool.
- Represent handoff as structured data attached to dispatch task state.
- Store pending handoffs in a dedicated SQLite table, while reusing existing pending approval service and UI patterns where practical.
- Store task events durably so the group chat execution stream is a projection of scheduler events, not a parser over agent prose.
- Store durable state in SQLite through AgentHub services.
- Render status and handoff cards in the existing conversation UI.
- Keep text protocol parsing as compatibility only.

## Core Model

The runtime flow is:

```text
User goal
  -> Orchestrator receives the request
  -> Orchestrator creates or revises a dispatch plan
  -> Agents execute child tasks
  -> AgentHub emits assigned and running task events
  -> Agents report progress, blockers, result submissions, or handoff requests through structured tools
  -> Agents may request handoff to an explicitly mentioned target agent
  -> AgentHub risk-classifies the handoff
  -> Orchestrator keeps final dispatch authority
  -> Low-risk handoff auto-dispatches
  -> High-risk handoff creates an editable confirmation card
  -> Orchestrator aggregates final results
```

## Task Status Protocol

Do not merge agent reports and scheduler-owned task state into one enum. An agent can report that it submitted a result, but AgentHub still has to verify evidence and acceptance criteria before the task becomes completed.

### Agent Report Types

Agents may actively report:

- `progress`: the agent has meaningful progress to expose in the execution stream.
- `blocked`: the agent cannot proceed without input or an external condition.
- `handoff_requested`: the agent completed its current boundary and is asking to transfer remaining work.

Agents submit final work by calling `report_task_result`. AgentHub then emits a `result_submitted` task event and begins verification. `result_submitted` is a system-owned event, not a `report_task_status` report type.

AgentHub should not depend on model self-reports for assignment and running state:

- `received` / assigned is emitted by the scheduler when a child task is created and assigned to an agent.
- `running` is emitted by AgentRunner when the child run starts producing model events, tool calls, or file operations.

### Scheduler Task State

Scheduler-owned task state should remain separate:

- `queued`
- `assigned`
- `running`
- `waiting_dependency`
- `waiting_approval`
- `verifying`
- `completed`
- `failed`
- `cancelled`

Correct completion flow:

```text
Agent calls report_task_result
  -> result_submitted event
  -> AgentHub runs evidence and acceptance gates
  -> verifying
  -> completed, failed, or blocked/remediation
```

The primary status path is structured tool reporting plus scheduler-generated events. `report_task_result` remains the final result tool. A new `report_task_status` tool should cover progress, blocked, and handoff-request reports.

Example shape:

```ts
type AgentReportType = 'progress' | 'blocked' | 'handoff_requested'

type DispatchTaskState =
  | 'queued'
  | 'assigned'
  | 'running'
  | 'waiting_dependency'
  | 'waiting_approval'
  | 'verifying'
  | 'completed'
  | 'failed'
  | 'cancelled'

interface AgentTaskStatusReport {
  type: AgentReportType
  summary: string
  completed?: string[]
  pending?: string[]
  blockers?: string[]
  changedFiles?: string[]
  artifactIds?: string[]
  evidence?: TaskEvidence[]
  handoff?: AgentHandoffRequest
}

interface TaskEvidence {
  type: 'command' | 'file' | 'artifact' | 'note'
  label: string
  command?: string
  path?: string
  artifactId?: string
  passed?: boolean
}
```

Text reports such as `[完成] @agent` and `[交接] @source -> @target` may be parsed as a fallback, but they must not be the authoritative path when structured tool data is available.

## Handoff Contract

Every handoff request must explicitly mention the suggested receiving agent. The source agent recommends a target; it does not own final dispatch authority. Orchestrator and AgentHub policy may approve, reject, or redirect the handoff.

In structured form, the source report stores `suggestedToAgentId`; in UI text, the suggestion is displayed as the current agent mention, such as `@Reviewer` or `@前端工程师`.

Example:

```ts
interface AgentHandoffRequest {
  id: string
  sourceTaskId: string
  parentRunId: string

  fromAgentId: string
  suggestedToAgentId: string | null
  suggestedToAgentMention?: string

  objective: string
  summary: string
  reason: string

  completed: string[]
  pending: string[]
  acceptanceCriteria: string[]

  relevantFiles: string[]
  changedFiles: string[]
  artifactIds: string[]
  evidence: TaskEvidence[]

  requiredCapabilities: string[]
  requestedTools: string[]
  requestedPermissions: string[]

  lineage: string[]
  handoffDepth: number
  handoffKey: string

  agentSuggestedRisk?: RiskLevel
}

type RiskLevel = 'low' | 'medium' | 'high'

interface HandoffDecision {
  requestId: string
  resolvedToAgentId: string | null
  decision: 'auto_approved' | 'pending_approval' | 'rejected'
  systemRiskLevel: RiskLevel
  systemRiskReasons: RiskReason[]
}

interface RiskReason {
  code: string
  message: string
}
```

Rules:

- Missing target mention: do not auto-dispatch; create a pending handoff requiring user or Orchestrator clarification.
- Unknown target mention: reject the handoff and ask for a valid target.
- Multiple target mentions: create a high-risk pending handoff by default.
- `@Orchestrator`: return control to Orchestrator for replanning.
- Store stable `agentId` values. UI labels use current agent names and may also show the historical name snapshot in details.
- Use `lineage`, `handoffDepth`, and `handoffKey` to prevent repeated or cyclic handoffs.
- Select the final recipient by capability, tools, current conflicts, user edits, and Orchestrator policy, not just the source agent's suggestion.

## Risk Classification

The source agent may suggest a risk level, but AgentHub must compute the authoritative risk level. Do not allow an agent to mark its own handoff as low risk and bypass policy.

Low-risk handoffs may auto-dispatch when all conditions are true:

- The receiving agent is explicit and resolves to one agent.
- The handoff is a natural downstream step, such as implementation to review or PRD to design.
- The handoff does not request dependency installation, database migration, deployment, security changes, or broad file rewrites.
- The handoff does not conflict with currently running tasks over the same target paths.
- The upstream task is not blocked or failed.

Controlled writes should not automatically become high risk. A write can be medium or low risk when all conditions are true:

- It stays in the same workspace.
- It belongs to an already approved plan or child task.
- Target paths are declared.
- No parallel task is writing the same files.
- No files are deleted or moved.
- No dependencies are installed.
- No database migrations run.
- No deployment or external publishing happens.
- The change is reviewable as a diff or backed by a pre-change snapshot.

High-risk handoffs require confirmation when any condition is true:

- The next step performs broad or undeclared project rewrites.
- The next step deletes, moves, or overwrites important files.
- The next step installs dependencies, migrates data, deploys, publishes, or changes security policy.
- The target agent is missing, ambiguous, or outside the current conversation.
- The upstream report includes blockers, uncertainty, or failed evidence.
- The handoff may overwrite files or conflict with a parallel task.
- The workflow crosses a major phase boundary, such as analysis to implementation or implementation to deployment.
- The request crosses workspace or conversation boundaries.
- The handoff is repeated for the same normalized work.
- The handoff depth reaches the configured limit.
- The suggested receiving agent lacks required capabilities or tools.

Medium-risk handoffs should also produce a confirmation card unless a later product decision introduces per-user automation settings.

Low-risk auto-dispatch should be guarded by an app setting or feature flag in the first implementation. Initially auto-dispatch only extremely low-risk work such as read-only analysis, review, documentation cleanup, result summarization, existing read-only checks, or independent artifact creation that does not overwrite files.

## Editable Handoff Cards

High-risk handoffs create an editable confirmation card. Users may edit:

- Receiving agent.
- Pending work.
- Acceptance criteria.
- Additional instructions.
- Whether to continue dispatch.

Users should not edit upstream facts:

- Completed work.
- Evidence.
- Changed files claimed by the upstream agent.
- Original source agent and source task.

Those fields remain visible as the upstream agent's record. If the user needs to correct them, the correction should be stored as reviewer/user annotation, not by mutating the original report.

Pending handoff shape:

```ts
interface PendingHandoff {
  id: string
  conversationId: string
  parentRunId: string
  sourceTaskId: string
  fromAgentId: string
  suggestedToAgentId: string | null
  resolvedToAgentId: string | null
  originalRequest: AgentHandoffRequest
  editableDraft: {
    resolvedToAgentId: string | null
    pending: string[]
    acceptanceCriteria: string[]
    instructions: string
  }
  agentSuggestedRisk?: RiskLevel
  systemRiskLevel: 'medium' | 'high'
  systemRiskReasons: RiskReason[]
  lineage: string[]
  handoffDepth: number
  handoffKey: string
  status: 'pending' | 'approved' | 'rejected' | 'dispatched'
  createdAt: number
  resolvedAt?: number
}
```

## Dispatch Integration

Approved or low-risk handoff should become a new `DispatchPlanItem` or equivalent child task. The generated child task input must include:

- Source agent and task.
- Completed work.
- Pending work.
- Relevant files.
- Relevant artifacts.
- Evidence.
- Acceptance criteria.
- User edits from the confirmation card.

AgentHub should prevent handoff loops:

- A handoff-generated task carries source lineage.
- Repeated handoff between the same agents for the same pending work should require Orchestrator review.
- A completed task report must not be routed again as a new user request.
- `handoffKey` should be derived from source task id, normalized pending work, suggested target, and relevant files.
- `handoffDepth` should have a conservative limit; reaching it requires user or Orchestrator intervention.

## Task Event Log

The group chat execution stream should be a projection of durable task events. AgentHub should maintain a current-state table for fast lookup and a task event log for audit, replay, UI timelines, and recovery.

Example event shape:

```ts
interface TaskEvent {
  id: string
  conversationId: string
  runId: string
  taskId: string
  agentId?: string

  type:
    | 'task_created'
    | 'task_assigned'
    | 'task_started'
    | 'progress_reported'
    | 'task_blocked'
    | 'handoff_requested'
    | 'handoff_approved'
    | 'handoff_rejected'
    | 'handoff_dispatched'
    | 'result_submitted'
    | 'verification_started'
    | 'task_completed'
    | 'task_failed'

  payload: unknown
  createdAt: number
}
```

Database ownership:

- `dispatch_tasks.current_state` stores the scheduler's current state for each task.
- `task_events` stores append-only events for timelines and audit.
- `pending_handoffs` stores editable handoff approvals and decisions.

The UI should consume task events and pending handoffs rather than infer workflow state from agent message text.

## UI Behavior

The conversation should support three display layers:

- Compact project manager summary: Orchestrator plan, current phase, blockers, and final result.
- Expandable execution stream: per-agent status cards for received, running, complete, blocked, and handoff.
- Handoff confirmation card: editable high-risk handoff review.

Status card examples:

```text
Frontend Engineer -> Reviewer

Completed:
- Implemented loading and disabled states.
- Fixed mobile input overflow.
- Verified pnpm typecheck.

Pending:
- Review visual consistency.
- Check Safari layout.

Files:
- src/components/message-input.tsx
- src/components/chat-panel.tsx

Risk: low, auto-dispatched to @Reviewer
```

The display mention should use current agent names, while details should preserve source metadata through stable ids.

## Data Ownership

AgentHub owns all durable state:

- Conversation messages.
- Dispatch plans and scheduler-owned task state.
- Task event log.
- Pending handoff approvals.
- Artifacts.
- Workspace evidence.

Feishu/Hermes concepts do not own any runtime state in the fused product.

## Testing Strategy

The first implementation should include deterministic tests before broad UI work:

- Status report schema validation.
- System-generated assigned and running events.
- Handoff target resolution by `agentId` and mention.
- Low-risk auto-dispatch classification.
- High-risk pending handoff creation.
- User-edited handoff approval producing a child task.
- Loop suppression for repeated handoff or completed reports.
- Capability and requested-tool mismatch classification.
- Idempotency through `handoffKey`.
- Regression cases adapted from the previous offline smoke cases, but without Feishu events.

## Migration Notes

Useful source ideas from the old project:

- `report_protocol`: status names, handoff semantics, reroute suppression.
- `handoff_planner`: completed/pending/files fields for handoff packages.
- `kanban_hooks`: downstream-unblocked thinking.
- `offline_e2e_runner`: deterministic end-to-end smoke tests.

Rejected source ideas for this phase:

- `feishu_adapter`.
- `feishu_setup`.
- Feishu readiness checks.
- Hermes Gateway operations.
- WSL Hermes Kanban command bridge.

## Implementation Decisions

These decisions are accepted for the first implementation plan:

- Add `report_task_status` for `progress`, `blocked`, and `handoff_requested`; keep `report_task_result` for final result submission.
- Add a dedicated `pending_handoffs` SQLite table.
- Add a durable task event log instead of deriving the execution stream from prose messages.
- Build a compact editable handoff card, not a full visual workflow editor.
- Gate low-risk auto-dispatch behind an app setting or feature flag and initially enable only extremely low-risk cases.

## First Implementation Boundary

The first implementation should complete this deterministic loop:

```text
1. Orchestrator creates child task.
2. System emits assigned and running task events.
3. Agent calls report_task_status for blocked or handoff_requested.
4. Agent calls report_task_result for final result submission.
5. Risk classifier computes system risk and decision.
6. Pending handoff writes to SQLite when approval is required.
7. User approves, edits, or rejects through a compact editable card.
8. Approved handoff produces a new dispatch task with the full handoff package.
9. Duplicate handoff and loop suppression prevent repeated dispatch.
10. AgentHub verifies result evidence before marking scheduler state completed.
11. Orchestrator aggregates final results.
```

Do not include in the first implementation:

- Full task graph visualization.
- User-authored risk rule editor.
- Multi-user approval.
- Cross-conversation handoff.
- Automatic creation or import of new agents.
- Drag-and-drop workflow editing.
- Full historical replay UI beyond the event stream needed for current conversation display.

## Approval Checkpoint

This revised design is ready to serve as the implementation-planning baseline. The implementation plan must update AgentHub's canonical OpenSpec and numbered specs before code changes, then keep the first build focused on the status protocol, handoff data model, risk classification, event persistence, and deterministic tests.
