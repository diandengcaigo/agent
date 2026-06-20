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
- `waiting_input`
- `waiting_approval`
- `verifying`
- `handed_off`
- `completed`
- `failed`
- `cancelled`

Blocked reports must include a blocker type so AgentHub can make deterministic scheduler transitions:

```ts
type BlockerType =
  | 'dependency'
  | 'user_input'
  | 'approval'
  | 'missing_capability'
  | 'missing_tool'
  | 'external_condition'
  | 'unrecoverable'
```

Mapping rules:

- `dependency` and `external_condition` -> `waiting_dependency`.
- `user_input` -> `waiting_input`.
- `approval` -> `waiting_approval`.
- `missing_capability` and `missing_tool` -> Orchestrator replan or re-dispatch; if no valid target exists, `failed`.
- `unrecoverable` -> `failed`.

`waiting_input` is intentionally separate from `waiting_approval`: waiting for a product/user answer is not the same as waiting for permission to perform a risky operation.

`handed_off` is a normal terminal state for the source task after a handoff is legally transferred. It is not the same as `completed`: `completed` means the original task scope passed verification, while `handed_off` means the current agent's execution boundary ended and remaining work moved to another dispatch task.

Handoff lifecycle state transitions:

- Auto-approved handoff: `running -> handed_off`.
- User-approved handoff: `waiting_approval -> handed_off`.
- Rejected handoff: `waiting_approval -> assigned` when Orchestrator should continue or revise the source task, or `waiting_approval -> waiting_input` when more user input is required.

`handed_off` participates in DAG completion differently from `completed`: the source agent lifecycle is terminal, but the parent run is not complete until the downstream dispatch task created by the handoff reaches a terminal result. The downstream task must join the active task set and dependency graph before aggregation can finish.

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
  | 'waiting_input'
  | 'waiting_approval'
  | 'verifying'
  | 'handed_off'
  | 'completed'
  | 'failed'
  | 'cancelled'

interface AgentTaskStatusReport {
  type: AgentReportType
  summary: string
  blockerType?: BlockerType
  completed?: string[]
  pending?: string[]
  blockers?: string[]
  changedFiles?: string[]
  artifactIds?: string[]
  evidence?: TaskEvidence[]
  handoff?: AgentHandoffRequest
}

interface AgentTaskStatusToolReport {
  type: AgentReportType
  summary: string
  blockerType?: BlockerType
  completed?: string[]
  pending?: string[]
  blockers?: string[]
  changedFiles?: string[]
  artifactIds?: string[]
  evidence?: TaskEvidence[]
  handoff?: AgentHandoffToolInput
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
interface AgentHandoffToolInput {
  suggestedToAgentId?: string | null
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
  requestedActions: string[]

  agentSuggestedRisk?: RiskLevel
}

interface AgentHandoffRequest extends AgentHandoffToolInput {
  id: string
  sourceTaskId: string
  parentRunId: string
  fromAgentId: string

  lineage: string[]
  handoffDepth: number
  requestKey: string
  dispatchKey?: string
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

Registry classes:

- Capability Registry: durable agent capabilities, such as `code_review` or `testing`.
- Tool Registry: callable tool ids, such as `fs_read` or `report_task_status`.
- Permission Registry: permission scopes, such as `workspace_write` or `external_publish`.
- Action Registry: semantic high-impact actions, such as `delete_file`, `move_file`, `database_migration`, `deploy`, and `security_policy_change`.

`requestedActions` must be normalized through the Action Registry and evaluated by risk classification before unknown values are downgraded to generic unknown-registry reasons.

```ts
interface ActionDefinition {
  id: string
  riskClass: RiskLevel
  requiresConfirmation: boolean
}
```

Rules:

- Trust boundary: `AgentHandoffToolInput` is model-supplied and may only contain business handoff fields; `AgentHandoffRequest` is AgentHub-internal and must be materialized by AgentRunner from the current child task context.
- Missing target mention: do not auto-dispatch; create a pending handoff requiring user or Orchestrator clarification.
- Unknown target mention: reject the handoff and ask for a valid target.
- Multiple target mentions: create a high-risk pending handoff by default.
- `@Orchestrator`: return control to Orchestrator for replanning.
- Store stable `agentId` values. UI labels use current agent names and may also show the historical name snapshot in details.
- Use `lineage`, `handoffDepth`, `requestKey`, and `dispatchKey` to prevent repeated or cyclic handoffs.
- Select the final recipient by capability, tools, current conflicts, user edits, and Orchestrator policy, not just the source agent's suggestion.

Use two idempotency keys:

- `requestKey`: generated from the original agent request, using `sourceTaskId`, normalized original pending work, `suggestedToAgentId`, and relevant files. It prevents an agent from repeatedly submitting the same handoff request and helps detect loops.
- `dispatchKey`: generated after approval from the final dispatch content, using `sourceTaskId`, normalized edited pending work, `resolvedToAgentId`, acceptance criteria, and relevant files. It prevents duplicate downstream task creation after user edits or repeated approval clicks.

## Risk Classification

The source agent may suggest a risk level, but AgentHub must compute the authoritative risk level. Do not allow an agent to mark its own handoff as low risk and bypass policy.

Risk classification should be deterministic and testable:

```ts
interface RiskAssessment {
  level: RiskLevel
  score: number
  reasons: RiskReason[]
  hardBlockReasons: RiskReason[]
  autoDispatchEligible: boolean
}
```

Hard high-risk reasons always require confirmation:

- `delete_file`
- `move_file`
- `dependency_install`
- `database_migration`
- `deploy`
- `external_publish`
- `security_policy_change`
- `cross_workspace`
- `cross_conversation`

Scored reasons:

- Existing file modification: `+2`
- Incomplete or undeclared target paths: `+2`
- Write-capable shell command: `+2`
- Major phase boundary: `+2`
- Failed evidence: `+3`
- Upstream blockers: `+3`
- Capability or tool mismatch: `+3`
- Parallel file conflict: `+4`
- Duplicate handoff: `+4`
- Maximum handoff depth reached: `+5`

Score bands:

- `0-1`: `low`
- `2-4`: `medium`
- `5+`: `high`

Feature flags still gate auto-dispatch: even when `level="low"`, only explicitly allowed low-risk task kinds may auto-dispatch during the first implementation.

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
  systemRiskLevel: RiskLevel
  systemRiskReasons: RiskReason[]
  lineage: string[]
  handoffDepth: number
  requestKey: string
  dispatchKey?: string
  requestedEventId: string
  pendingApprovalEventId?: string
  status: 'pending' | 'approved' | 'rejected' | 'dispatched'
  version: number
  resolvedBy?: string
  dispatchedTaskId?: string
  dispatchAttemptedAt?: number
  createdAt: number
  resolvedAt?: number
}
```

Approval and dispatch must be transactional. The approval path must run as one SQLite transaction:

```text
BEGIN TRANSACTION
1. Check PendingHandoff.status === 'pending'.
2. Check optimistic-lock version.
3. Update the handoff as approved or dispatched.
4. Create the downstream dispatch task.
5. Insert handoff_approved event.
6. Insert handoff_dispatched event.
7. Store dispatchedTaskId, dispatchKey, resolvedBy, dispatchAttemptedAt, and increment version.
COMMIT
```

Any failure rolls back all changes. This prevents approved handoffs without child tasks, duplicate child tasks from repeated clicks, state updates without events, and events without matching state.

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
- `requestKey` should be derived from source task id, normalized original pending work, suggested target, and relevant files.
- `dispatchKey` should be derived from source task id, normalized edited pending work, resolved target, acceptance criteria, and relevant files.
- `handoffDepth` should have a conservative limit; reaching it requires user or Orchestrator intervention.

## Task Event Log

The group chat execution stream should be a projection of durable task events. AgentHub should maintain a current-state table for fast lookup and a task event log for audit, replay, UI timelines, and recovery.

Task events must be a typed discriminated union. Each event type owns a specific payload shape.

```ts
interface TaskEventBase {
  id: string
  conversationId: string
  dispatchTaskRowId: string
  runId: string
  taskId: string
  agentId?: string

  sequence: number
  eventOrdinal: number
  schemaVersion: number

  actorType: 'system' | 'agent' | 'user' | 'orchestrator'
  actorId?: string

  correlationId: string
  causationId?: string
  idempotencyKey?: string

  createdAt: number
}

interface TaskEventPayloadMap {
  task_created: { task: DispatchPlanItem }
  task_assigned: { assignedAgentId: string }
  task_started: { childRunId: string }
  progress_reported: AgentTaskStatusReport
  task_blocked: AgentTaskStatusReport
  handoff_requested: AgentHandoffRequest
  handoff_pending_approval: { pendingHandoffId: string }
  handoff_approved: { pendingHandoffId?: string; resolvedToAgentId: string; approvalSource: 'policy' | 'user' }
  handoff_rejected: { pendingHandoffId?: string; reason?: string }
  handoff_dispatched: { pendingHandoffId?: string; dispatchedTaskId: string }
  result_submitted: AgentTaskResultReport
  verification_started: { requiredCommands: number }
  task_completed: { summary: string; evidenceCount: number }
  task_failed: { reason: string }
}

type TaskEvent = {
  [K in keyof TaskEventPayloadMap]: TaskEventBase & { type: K; payload: TaskEventPayloadMap[K] }
}[keyof TaskEventPayloadMap]
```

Required event metadata:

- `sequence`: stable per-task ordering.
- `eventOrdinal`: stable per-conversation ordering for replay and chat projection.
- `schemaVersion`: payload compatibility for future migrations.
- `correlationId`: groups all tasks and handoffs under the same user goal or parent run.
- `causationId`: points to the event that caused the current event, such as `handoff_requested -> handoff_approved -> handoff_dispatched`.

Task-local audit ordering uses `(dispatchTaskRowId, sequence)`. Conversation-level execution replay must use `eventOrdinal`, a monotonically increasing integer assigned by SQLite as a global autoincrement value at insert time, so events from multiple tasks render in one stable stream after refresh without `MAX()+1` races. `eventOrdinal` may have gaps and does not need to restart per conversation.
- `idempotencyKey`: prevents duplicate event effects for repeated requests.

Database ownership:

- `dispatch_tasks.current_state` stores the scheduler's current state for each task.
- `task_events` stores append-only events for timelines and audit.
- `pending_handoffs` stores editable handoff approvals and decisions.

Task state and events must also update atomically:

```text
BEGIN TRANSACTION
1. Validate the current state allows the requested transition.
2. Update dispatch_tasks.current_state.
3. Increment stateVersion and lastEventSequence.
4. Insert the typed task event with the next sequence.
COMMIT
```

The UI should consume task events and pending handoffs rather than infer workflow state from agent message text.

## Capability, Tool, And Permission Registry

Handoff capability, tool, and permission fields are stored as strings, but values must be validated and normalized through registries. Free-form strings are not acceptable for matching or risk decisions.

```ts
interface CapabilityDefinition {
  id: string
  label: string
  description: string
}

interface ToolDefinition {
  id: string
  riskClass: RiskLevel
  requiredPermissions: string[]
}

interface PermissionDefinition {
  id: string
  scope: 'workspace' | 'system' | 'network' | 'external'
}
```

Initial capability ids should include:

- `code_analysis`
- `code_write`
- `code_review`
- `documentation`
- `testing`
- `ui_design`
- `database_design`

Initial permission ids should include:

- `workspace_read`
- `workspace_write`
- `shell_execute`
- `network_access`
- `dependency_install`
- `external_publish`

Handoff requests that include unknown capabilities, tools, or permissions must either normalize to known ids or be classified as at least medium risk with a clear `unknown_registry_value` reason.

## UI Behavior

The conversation should support three display layers:

- Compact project manager summary: Orchestrator plan, current phase, blockers, and final result.
- Expandable execution stream: per-agent status cards for received, running, complete, blocked, and handoff.
- Handoff confirmation card: editable high-risk handoff review.

The UI must distinguish submitted results from verified completion:

- `result_submitted`: show "submitted, waiting for verification" and do not mark the task green.
- `verification_started`: show "verifying".
- `task_completed`: show green "verified complete".
- `task_failed`: show failed state with error or blocker details.

Do not show a green completed state immediately after `report_task_result`; completion belongs to the scheduler after verification.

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
- Idempotency through `requestKey` and `dispatchKey`.
- Transaction rollback for handoff approval and dispatch.
- Typed task event payload handling.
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
- Add `BlockerType` and `waiting_input`; map blocked reports deterministically to scheduler states or replanning.
- Add a dedicated `pending_handoffs` SQLite table.
- Require transaction boundaries for pending handoff approval, downstream task creation, task state updates, and task event insertion.
- Use separate original-request and final-dispatch idempotency keys.
- Add a durable task event log instead of deriving the execution stream from prose messages.
- Model `TaskEvent` as a typed discriminated union with sequence, schema version, actor, correlation, causation, and idempotency metadata.
- Add deterministic `RiskAssessment` with hard high-risk reasons, scoring, and feature-flag gating.
- Validate capability, requested tool, and permission ids through registries.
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
