# AgentHub Native Multi-Agent Fusion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build AgentHub-native multi-agent status, handoff, approval, event-log, and risk-classification behavior without using Feishu as a runtime entrypoint.

**Architecture:** Keep Orchestrator as the only scheduler. Add scheduler-owned dispatch task state plus append-only task events, a dedicated pending handoff model, a `report_task_status` tool for progress/blocked/handoff requests, and deterministic services for handoff risk, idempotency, transactions, and approval. Preserve `report_task_result` as the final result-submission tool and continue using existing AgentRunner evidence gates before marking tasks completed.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, SQLite, Drizzle, better-sqlite3 bootstrap DDL, zod, Vitest, existing SSE StreamEvent and ToolRegistry patterns.

---

## File Structure

- Modify `openspec/specs/orchestrator/spec.md`: add requirements for scheduler state, task events, status reports, handoff decisions, and transactional approval.
- Modify `openspec/specs/tools/spec.md`: add `report_task_status` and clarify `report_task_result` emits `result_submitted` through AgentRunner.
- Modify `openspec/specs/persistence/spec.md`: add `dispatch_tasks`, `task_events`, and `pending_handoffs` persistence requirements.
- Modify `specs/06-orchestrator-flow.md`: update child task state flow, blocked mapping, handoff lifecycle, and event log semantics.
- Modify `specs/07-tools.md`: document `report_task_status` and updated `report_task_result` ownership.
- Modify `specs/08-db-schema.md`: document the new tables and transaction rules.
- Modify `src/shared/types.ts`: add typed contracts for agent status reports, blockers, task states, task events, handoff requests, handoff decisions, risk reasons, and pending handoffs.
- Create `src/server/capability-registry.ts`: canonical capability, tool, and permission identifiers plus validation helpers.
- Create `src/server/task-event-service.ts`: append task events transactionally and update dispatch task state with legal transitions.
- Create `src/server/pending-handoff-service.ts`: create, approve, reject, and dispatch pending handoffs with transactions and optimistic locking.
- Create `src/server/handoff-risk.ts`: deterministic risk classification, target resolution, idempotency key generation, and loop checks.
- Create `src/server/task-status-report.ts`: zod schemas and normalization for `report_task_status`.
- Create `src/server/tools/report-task-status.ts`: ToolRegistry entry for progress, blocked, and handoff-request reports.
- Modify `src/server/tools/registry.ts`: register `reportTaskStatusTool`.
- Modify `src/server/agent-runner.ts`: emit task events, persist dispatch task state, read `report_task_status` tool results, process handoff requests, and emit `result_submitted` before final verification.
- Modify `src/db/schema.ts`: add Drizzle table definitions for dispatch tasks, task events, and pending handoffs.
- Modify `src/db/bootstrap.ts`: add idempotent DDL and indexes for packaged app startup.
- Modify `src/shared/types.ts` StreamEvent union: add `task.event`, `handoff.pending`, and `handoff.resolved`.
- Create `src/app/api/conversations/[id]/pending-handoffs/route.ts`: list pending handoffs for a conversation.
- Create `src/app/api/conversations/[id]/pending-handoffs/[handoffId]/route.ts`: approve or reject pending handoffs.
- Create `src/app/api/conversations/[id]/task-events/route.ts`: reload durable task events for a conversation after refresh.
- Create `src/components/pending-handoff-card.tsx`: compact editable handoff approval card.
- Modify `src/components/chat-panel.tsx` and `src/components/stream-provider.tsx`: surface pending handoff cards and task events using existing pending flows.
- Create `src/test/native-handoff-test-db.ts`, `src/test/native-handoff-fixtures.ts`, and `src/test/route-test-utils.ts`: shared SQLite and route test utilities for transaction and API tests.
- Add focused tests beside implementation files with `*.test.ts`.

---

## Task 0: Implementation Plan Hardening

**Purpose:** Apply these corrections before starting Task 1 implementation. This task turns the design baseline into an executable implementation plan and supersedes any later snippet that conflicts with it.

**Files:**
- Modify: `docs/superpowers/plans/2026-06-20-agenthub-native-multi-agent-fusion.md`
- Reference: `docs/superpowers/specs/2026-06-20-agenthub-native-multi-agent-fusion-design.md`

- [x] **Step 1: Separate tool input from internal handoff request**

Use two contracts:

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
  relevantFiles?: string[]
  changedFiles?: string[]
  artifactIds?: string[]
  evidence?: TaskEvidence[]
  requiredCapabilities?: string[]
  requestedTools?: string[]
  requestedPermissions?: string[]
  requestedActions?: string[]
  agentSuggestedRisk?: 'low' | 'medium' | 'high'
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
```

The model-facing `report_task_status` schema MUST accept only `AgentHandoffToolInput`. `AgentRunner` creates `id`, `sourceTaskId`, `parentRunId`, `fromAgentId`, `lineage`, `handoffDepth`, `requestKey`, and `dispatchKey` after validation and before persistence.

- [x] **Step 2: Harden status report validation**

`blocked` reports MUST require `blockerType`. `handoff_requested` reports MUST include a handoff object and at least one of `suggestedToAgentId` or `suggestedToAgentMention`.

```ts
.superRefine((value, ctx) => {
  if (value.type === 'blocked' && !value.blockerType) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['blockerType'], message: 'blockerType is required when type is blocked' })
  }
  if (value.type === 'handoff_requested') {
    if (!value.handoff) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['handoff'], message: 'handoff is required when type is handoff_requested' })
    } else if (!value.handoff.suggestedToAgentId && !value.handoff.suggestedToAgentMention) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['handoff'], message: 'handoff target is required' })
    }
  }
})
```

- [x] **Step 3: Keep registry unknowns visible**

Registry helpers MUST return `{ known, unknown }`, never silently discard unknown values. Risk classification consumes `unknown` values and adds `unknown_registry_value` reasons with weight `3`.

```ts
interface RegistryNormalizationResult<T extends string> {
  known: T[]
  unknown: string[]
}
```

- [x] **Step 4: Replace approval service with server-owned approve-and-dispatch**

Do not implement a client-driven `approvePendingHandoff` that accepts `dispatchKey`, `dispatchedTaskId`, `dispatchTaskRowId`, or `resolvedBy` from the browser. Implement a server-owned service:

```ts
export async function approveAndDispatchPendingHandoff(args: {
  conversationId: string
  pendingHandoffId: string
  expectedVersion: number
  resolvedToAgentId: string
  editedDraft: PendingHandoffEditableDraft
  resolvedBy: 'user'
}): Promise<{ dispatchedTaskId: string; dispatchTaskRowId: string }>
```

Inside one transaction the service MUST:

1. Load the pending handoff and validate `row.conversationId === args.conversationId`.
2. Check `status === 'pending'` and `version === expectedVersion`.
3. Merge the edited draft into a new downstream dispatch plan item.
4. Recompute target resolution, risk, `requestKey`, and `dispatchKey` server-side.
5. Insert the downstream `dispatch_tasks` row.
6. CAS update the pending handoff row and check affected row count is exactly `1`.
7. Write `handoff_approved` and `handoff_dispatched` task events.
8. Return generated task identifiers.

The task-event service MUST expose `appendTaskEventInTransaction(tx, args)` so approval/rejection does not nest transactions.

- [x] **Step 5: Restrict pending handoff API inputs**

The browser may send only editable approval data:

```ts
const BodySchema = z.object({
  action: z.enum(['approve', 'reject']),
  version: z.number().int().nonnegative(),
  resolvedToAgentId: z.string().min(1).optional(),
  pending: z.array(z.string().min(1)).optional(),
  acceptanceCriteria: z.array(z.string().min(1)).optional(),
  instructions: z.string().optional(),
  rejectionResolution: z.enum(['resume_source', 'request_input', 'cancel_source']).optional(),
  reason: z.string().optional(),
})
```

The API MUST derive user identity server-side, validate the route conversation id against `pendingHandoff.conversationId`, and call `approveAndDispatchPendingHandoff` or `rejectPendingHandoff` with server-derived identifiers only.

- [x] **Step 6: Make database idempotency enforceable**

Use unique indexes in Drizzle and bootstrap DDL:

```text
uq_task_events_task_sequence ON task_events(dispatch_task_row_id, sequence)
uq_task_events_task_idempotency ON task_events(dispatch_task_row_id, idempotency_key) WHERE idempotency_key IS NOT NULL
uq_pending_handoffs_request_key ON pending_handoffs(request_key)
uq_pending_handoffs_dispatch_key ON pending_handoffs(dispatch_key) WHERE dispatch_key IS NOT NULL
uq_dispatch_tasks_parent_task ON dispatch_tasks(parent_run_id, task_id)
```

- [x] **Step 7: Harden risk classification**

Risk classifier MUST apply hard high-risk rules before scoring:

```text
delete_file, move_file, dependency_install, database_migration, deploy,
external_publish, security_policy_change, cross_workspace, cross_conversation
```

`deploy_artifact` and `deploy_workspace` are hard high-risk actions. `allowedAutoDispatchKinds` MUST gate auto-dispatch. Missing, ambiguous, unknown, cross-conversation, or cross-workspace target resolution MUST prevent auto-dispatch.

- [x] **Step 8: Preserve type/payload relation for task events**

Use the authoritative `TaskEventPayloadMap` defined in Task 0.5 and generic append args:

```ts
type AppendTaskEventArgs<K extends keyof TaskEventPayloadMap = keyof TaskEventPayloadMap> = {
  dispatchTaskRowId: string
  toState?: DispatchTaskState
  type: K
  payload: TaskEventPayloadMap[K]
  actorType: TaskEventActorType
  actorId?: string
  causationId?: string
  idempotencyKey?: string
}
```

- [x] **Step 9: Complete state machine remediation paths**

`queued` and `assigned` MUST be able to transition to `failed` for child-run startup failures. `verifying` MUST support failed verification remediation by transitioning back to `assigned`, `running`, `waiting_input`, or `waiting_dependency`, or by adding a dedicated `remediation` state before implementation.

`missing_capability` and `missing_tool` blockers MUST return a resolver action such as `replan`, `redispatch`, `fail`, or a state transition; they must not blindly map to `waiting_dependency`.

- [x] **Step 10: Complete UI approval loop and integration tests**

The pending handoff card MUST include receiving-agent selection, editable pending work, editable acceptance criteria, editable instructions, Approve, Reject, loading/error states, API calls, and version-conflict handling.

Test coverage MUST include SQLite integration for approval dispatch, rollback on failed event insert, duplicate approval/idempotency, unique constraints, route conversation mismatch, registry unknown values, blocked schema validation, UI approval/rejection flow, and the separation between `result_submitted` and `task_completed`.

---

## Task 0.5: Lifecycle And Event Projection Closure

**Purpose:** Close the remaining execution lifecycle gaps before code execution. This task supersedes later snippets that conflict with these contracts.

- [x] **Step 1: Add `handed_off` source task terminal state**

`DispatchTaskState` MUST include `handed_off`.

```text
auto-approved handoff: running -> handed_off
user-approved handoff: waiting_approval -> handed_off
rejected handoff: waiting_approval -> assigned or waiting_input, decided by Orchestrator
```

`handed_off` is a normal terminal state for the source task, but it is not `completed`; it means the remaining work was legally transferred.

- [x] **Step 2: Use one authoritative `TaskEventPayloadMap`**

Define `TaskEventPayloadMap` once in shared types and derive `TaskEvent` from it. Do not maintain a separate manually written union with divergent payloads.

```ts
export interface TaskEventPayloadMap {
  task_created: { task: DispatchPlanItem }
  task_assigned: { assignedAgentId: string }
  task_started: { childRunId: string }
  progress_reported: AgentTaskStatusReport
  task_blocked: AgentTaskStatusReport
  handoff_requested: AgentHandoffRequest
  handoff_pending_approval: { pendingHandoffId: string }
  handoff_approved: {
    pendingHandoffId?: string
    resolvedToAgentId: string
    approvalSource: 'policy' | 'user'
  }
  handoff_rejected: { pendingHandoffId?: string; reason?: string }
  handoff_dispatched: { pendingHandoffId?: string; dispatchedTaskId: string }
  result_submitted: AgentTaskResultReport
  verification_started: { requiredCommands: number }
  task_completed: { summary: string; evidenceCount: number }
  task_failed: { reason: string }
}

export type TaskEvent = {
  [K in keyof TaskEventPayloadMap]: TaskEventBase & { type: K; payload: TaskEventPayloadMap[K] }
}[keyof TaskEventPayloadMap]
```

- [x] **Step 3: Record complete source lifecycle for both handoff paths**

`dispatchHandoffInTransaction()` MUST always write source-task events:

```text
auto: handoff_requested -> handoff_approved(policy) -> handoff_dispatched -> handed_off
manual: handoff_requested -> handoff_pending_approval -> handoff_approved(user) -> handoff_dispatched -> handed_off
reject: handoff_rejected -> assigned or waiting_input
```

`handoff_approved` and `handoff_dispatched` payloads use optional `pendingHandoffId` so auto dispatch has the same observable lifecycle without creating a pending row.

- [x] **Step 4: Emit SSE only after transaction commit**

Persistence services return committed artifacts; callers emit after the transaction resolves.

```ts
interface PersistedHandoffResult {
  taskEvents: TaskEvent[]
  pendingHandoff?: PendingHandoff
  dispatchedTaskId?: string
  dispatchTaskRowId?: string
  sourceFinalState: DispatchTaskState
}
```

Do not call `emitStreamEvent()` inside a transaction callback.

- [x] **Step 5: Build complete handoff risk context in AgentRunner**

Add:

```ts
async function buildHandoffRiskContext(
  request: AgentHandoffRequest,
  childContext: ChildTaskContext,
): Promise<RiskClassifierOptions>
```

It must compute file conflicts, capability/tool gaps, failed evidence, upstream blockers, missing target paths, cross-workspace, cross-conversation, major phase boundary, existing file modification, duplicate request, handoff depth, and unknown registry values. User approval must recompute with the same builder.

- [x] **Step 6: Preserve hard high-risk action semantics**

Add `requestedActions: ActionId[]` to model input and internal request, or ensure the risk classifier receives raw unnormalized tool/permission/action strings before registry filtering. Hard high-risk values such as `delete_file`, `move_file`, `database_migration`, and `security_policy_change` MUST remain high risk, not degrade to `unknown_registry_value`.

- [x] **Step 7: Return structured target resolution**

Target resolution MUST return:

```ts
type AgentTargetResolution =
  | { status: 'resolved'; agentId: string }
  | { status: 'missing' }
  | { status: 'unknown'; mention: string }
  | { status: 'ambiguous'; candidateIds: string[] }
  | { status: 'orchestrator' }
```

Handle outcomes as: missing -> pending clarification; unknown -> reject/request valid Agent; ambiguous -> high-risk pending; orchestrator -> replan.

- [x] **Step 8: Fix report_task_status schema defaults**

`suggestedToAgentId` must be optional nullable. Optional handoff arrays should default to `[]` so mention-only handoffs validate:

```ts
suggestedToAgentId: z.string().nullable().optional()
relevantFiles: z.array(z.string().min(1)).default([])
changedFiles: z.array(z.string().min(1)).default([])
artifactIds: z.array(z.string().min(1)).default([])
evidence: z.array(TaskEvidenceSchema).default([])
requiredCapabilities: z.array(z.string().min(1)).default([])
requestedTools: z.array(z.string().min(1)).default([])
requestedPermissions: z.array(z.string().min(1)).default([])
requestedActions: z.array(z.string().min(1)).default([])
```

- [x] **Step 9: Finish result verification lifecycle**

AgentRunner must write:

```text
result_submitted -> verifying
verification_started
task_completed -> completed
task_failed -> failed
```

Recoverable verification failures may transition back to `assigned`, `running`, `waiting_input`, or `waiting_dependency` according to remediation policy.

- [x] **Step 10: Add task event projection UI and stable ordering**

Add `eventOrdinal` to `task_events` and use it for conversation-level ordering. Store should include:

```ts
taskEvents: Record<string, TaskEvent>
taskEventIdsByConversation: Record<string, string[]>
```

Handle `case 'task.event'` and render a minimal `<TaskEventCard event={event} />` for assigned, running, progress, blocked, submitted, verifying, completed, failed, and handoff events.

- [x] **Step 11: Define reusable SQLite test utilities**

Create:

```text
src/test/native-handoff-test-db.ts
src/test/native-handoff-fixtures.ts
src/test/route-test-utils.ts
```

These utilities must use the real bootstrap/schema path, support deterministic fixtures, support event-insert failure injection, and exercise actual route handlers where applicable.

---

## Task 0.6: Runtime Closure Pass

**Purpose:** Close runtime correctness gaps before implementation starts. This task supersedes later snippets that conflict with scheduler, idempotency, causation, risk, and testability rules.

- [x] **Step 1: Make queued downstream tasks executable**

`dispatchHandoffInTransaction()` only persists queued work. After commit, the caller must publish `dispatch.task_queued`; the Orchestrator/Scheduler must claim queued tasks with CAS:

```text
queued -> assigned -> running
```

Startup and recovery must scan `dispatch_tasks.current_state = 'queued'` and enqueue those tasks. API approval paths must notify the same scheduler queue; they cannot rely on an already-active in-memory orchestrator loop noticing DB rows.

- [x] **Step 2: Allocate `eventOrdinal` without races**

Do not use `MAX(event_ordinal)+1`. Use SQLite global autoincrement:

```sql
event_ordinal INTEGER PRIMARY KEY AUTOINCREMENT,
id TEXT NOT NULL UNIQUE
```

Conversation replay still uses `WHERE conversation_id = ? ORDER BY event_ordinal`. Gaps are acceptable.

- [x] **Step 3: Use event-level idempotency keys**

Business keys and event idempotency keys are separate:

```text
${requestKey}:requested
${requestKey}:pending
${requestKey}:rejected
${dispatchKey}:approved
${dispatchKey}:dispatched
${dispatchKey}:task_created
```

Never reuse bare `requestKey` or bare `dispatchKey` for multiple task events on the same task.

- [x] **Step 4: Store real event ids in `causationId`**

`causationId` must point to a prior `TaskEvent.id`, not a request or dispatch key:

```text
handoff_requested.id -> handoff_pending_approval.causationId
handoff_approved.id -> handoff_dispatched.causationId
handoff_dispatched.id -> task_created.causationId
```

For manual approval across transactions, persist `requestedEventId` and `pendingApprovalEventId` on `pending_handoffs` or query them by event idempotency key.

- [x] **Step 5: Add Action Registry and preserve unknown metadata**

Add:

```ts
export const ACTION_IDS = [
  'delete_file',
  'move_file',
  'database_migration',
  'deploy',
  'external_publish',
  'security_policy_change',
] as const
```

Implement `normalizeActionIds()`. `materializeHandoffRequest()` must return registry unknowns instead of discarding them:

```ts
interface MaterializedHandoff {
  request: AgentHandoffRequest
  targetResolution: AgentTargetResolution
  registryUnknowns: {
    capabilities: string[]
    tools: string[]
    permissions: string[]
    actions: string[]
  }
}
```

- [x] **Step 6: Fully handle target resolution outcomes**

Always create an internal request, even when target resolution is not `resolved`, with `suggestedToAgentId: null`. Then:

```text
missing -> pending clarification card
unknown -> reject/request valid Agent
ambiguous -> high-risk pending approval
orchestrator -> Orchestrator replan
resolved -> normal risk classification
```

This preserves the `handoff_requested` audit event for all outcomes.

- [x] **Step 7: Recompute full risk context during manual approval**

Add:

```ts
async function buildPersistedHandoffRiskContext(tx, {
  pendingHandoff,
  editedDraft,
  resolvedToAgentId,
}): Promise<RiskClassifierOptions>
```

Manual approval can proceed with high risk, but persisted risk level and reasons must reflect current DB state and edited target.

- [x] **Step 8: Publish API approval/rejection events after commit**

`approveAndDispatchPendingHandoff()` and `rejectPendingHandoff()` must return `PersistedHandoffResult`. The service/application layer must publish `task.event` and `handoff.resolved` after successful transaction commit using the injected publisher and scheduler, so API routes do not call an undefined publish helper and all open conversation views update.

- [x] **Step 9: Connect `handed_off` to DAG completion**

`handed_off` is terminal for the source task only. Parent run aggregation must include the downstream task created by the handoff and wait for that task's final result. Dependency readiness and active task sets must treat handoff-created tasks as part of the current run.

- [x] **Step 10: Make services testable with DB and publisher injection**

Create service factories:

```ts
export function createPendingHandoffService(deps: {
  db: DatabaseClient
  eventPublisher: EventPublisher
  scheduler: SchedulerQueue
}) { ... }
```

Production injects the real DB and event bus; tests inject in-memory DB and fake publisher/scheduler. SQLite integration tests must exercise the same service code path as production.

---

## Task 1: Specs And Contract Baseline

**Files:**
- Modify: `openspec/specs/orchestrator/spec.md`
- Modify: `openspec/specs/tools/spec.md`
- Modify: `openspec/specs/persistence/spec.md`
- Modify: `specs/06-orchestrator-flow.md`
- Modify: `specs/07-tools.md`
- Modify: `specs/08-db-schema.md`
- Reference: `docs/superpowers/specs/2026-06-20-agenthub-native-multi-agent-fusion-design.md`

- [x] **Step 1: Update OpenSpec orchestrator requirements**

Add these requirements to `openspec/specs/orchestrator/spec.md` after the existing child task report requirements:

```markdown
### Requirement: Dispatch task state SHALL be scheduler-owned

AgentHub MUST store scheduler-owned dispatch task state separately from agent-reported status. Agent reports may request progress, blocked, handoff, or final-result submission, but only AgentHub may transition a task to `completed`, `failed`, or `cancelled`.

#### Scenario: Child submits final result
- **WHEN** a child task calls `report_task_result`
- **THEN** AgentHub records a `result_submitted` task event
- **AND** transitions the task to `verifying`
- **AND** only transitions to `completed` after evidence and acceptance gates pass.

#### Scenario: Child reports blocked
- **WHEN** a child task calls `report_task_status` with `type="blocked"`
- **THEN** AgentHub maps the blocker to `waiting_dependency`, `waiting_input`, `waiting_approval`, a replan, or `failed`
- **AND** records a typed `task_blocked` event.

### Requirement: Handoff requests SHALL preserve Orchestrator dispatch authority

Agent handoff reports MUST be treated as requests with suggested recipients. Orchestrator policy, user edits, capability matching, conflicts, and risk classification determine the final recipient.

#### Scenario: Agent requests handoff to Reviewer
- **WHEN** a child task reports `handoff_requested` with `suggestedToAgentId`
- **THEN** AgentHub computes system risk and a handoff decision
- **AND** either auto-dispatches a low-risk task or creates a pending handoff approval.

### Requirement: Task events SHALL be durable and typed

AgentHub MUST write typed task events transactionally with task state changes. The execution stream UI SHALL render from task events and pending handoffs, not from natural-language parsing.

#### Scenario: Task state changes
- **WHEN** dispatch task state changes
- **THEN** AgentHub updates current state and inserts the corresponding task event in the same database transaction.
```

- [x] **Step 2: Update OpenSpec tools requirements**

Add this to `openspec/specs/tools/spec.md` near `report_task_result`:

```markdown
### Requirement: Child tasks SHALL report non-final status separately from final results

AgentHub MUST provide `report_task_status` for progress, blocked, and handoff-request reports. `report_task_result` remains the final result-submission tool and SHALL NOT be used for progress updates.

#### Scenario: Child reports handoff request
- **WHEN** `report_task_status` receives `type="handoff_requested"`
- **THEN** AgentHub validates the handoff package
- **AND** returns a normalized report to AgentRunner for risk classification and dispatch handling.

#### Scenario: Child submits final result
- **WHEN** `report_task_result` succeeds
- **THEN** AgentRunner emits `result_submitted`
- **AND** runs verification before task completion.
```

- [x] **Step 3: Update persistence requirements**

Add this to `openspec/specs/persistence/spec.md`:

```markdown
### Requirement: Multi-agent dispatch state SHALL be persisted

AgentHub MUST persist dispatch task current state, append-only task events, and pending handoff approvals in SQLite.

#### Scenario: Pending handoff is approved
- **WHEN** a pending handoff is approved
- **THEN** AgentHub updates the pending handoff row, creates the downstream dispatch task, stores `handoff_approved` and `handoff_dispatched` events, and records `dispatchedTaskId` in one transaction.

#### Scenario: Duplicate approval request arrives
- **WHEN** the same pending handoff approval is submitted twice
- **THEN** AgentHub uses `version` plus server-generated `dispatchKey` and `dispatchedTaskId` to avoid creating duplicate downstream tasks.
```

- [x] **Step 4: Update numbered specs**

Add matching sections to:

```text
specs/06-orchestrator-flow.md
specs/07-tools.md
specs/08-db-schema.md
```

Use the same terms across all three files:

```text
AgentReportType: progress | blocked | handoff_requested
DispatchTaskState: queued | assigned | running | waiting_dependency | waiting_input | waiting_approval | verifying | handed_off | completed | failed | cancelled
BlockerType: dependency | user_input | approval | missing_capability | missing_tool | external_condition | unrecoverable
TaskEvent: typed discriminated union derived from TaskEventPayloadMap with sequence, eventOrdinal, schemaVersion, actorType, correlationId, causationId, and event-level idempotencyKey
PendingHandoff: versioned row with requestKey, dispatchKey, requestedEventId, pendingApprovalEventId, resolvedBy, dispatchedTaskId, and dispatchAttemptedAt
ActionRegistry: semantic high-risk actions normalized separately from tools and permissions
```

- [x] **Step 5: Commit specs**

Run:

```powershell
git diff -- openspec/specs/orchestrator/spec.md openspec/specs/tools/spec.md openspec/specs/persistence/spec.md specs/06-orchestrator-flow.md specs/07-tools.md specs/08-db-schema.md
git add openspec/specs/orchestrator/spec.md openspec/specs/tools/spec.md openspec/specs/persistence/spec.md specs/06-orchestrator-flow.md specs/07-tools.md specs/08-db-schema.md
git commit -m "spec(orchestrator): define native handoff execution contracts"
```

Expected: one spec-only commit.

---

## Task 2: Shared Types And Registries

**Files:**
- Modify: `src/shared/types.ts`
- Create: `src/server/capability-registry.ts`
- Test: `src/server/capability-registry.test.ts`

- [x] **Step 1: Write failing registry tests**

Create `src/server/capability-registry.test.ts`:

```ts
import { describe, expect, it } from 'vitest'

import {
  normalizeActionIds,
  normalizeCapabilityIds,
  normalizePermissionIds,
  normalizeRequestedToolIds,
} from './capability-registry'

describe('capability-registry', () => {
  it('keeps canonical capability ids and returns unknown values for risk classification', () => {
    expect(normalizeCapabilityIds(['code_review', 'front-end', 'testing'])).toEqual({
      known: ['code_review', 'testing'],
      unknown: ['front-end'],
    })
  })

  it('keeps canonical tool ids and returns unknown display names', () => {
    expect(normalizeRequestedToolIds(['fs_read', 'read_file', 'bash'])).toEqual({
      known: ['fs_read', 'bash'],
      unknown: ['read_file'],
    })
  })

  it('keeps canonical permission ids', () => {
    expect(normalizePermissionIds(['workspace_read', 'external_publish', 'publish'])).toEqual({
      known: ['workspace_read', 'external_publish'],
      unknown: ['publish'],
    })
  })

  it('keeps canonical action ids and returns unknown actions', () => {
    expect(normalizeActionIds(['delete_file', 'format_disk', 'deploy'])).toEqual({
      known: ['delete_file', 'deploy'],
      unknown: ['format_disk'],
    })
  })
})
```

- [x] **Step 2: Run failing test**

Run:

```powershell
pnpm exec vitest run src/server/capability-registry.test.ts
```

Expected: FAIL because `src/server/capability-registry.ts` does not exist.

- [x] **Step 3: Implement registry**

Create `src/server/capability-registry.ts`:

```ts
export const CAPABILITY_IDS = [
  'code_analysis',
  'code_write',
  'code_review',
  'documentation',
  'testing',
  'ui_design',
  'database_design',
] as const

export const REQUESTED_TOOL_IDS = [
  'fs_list',
  'fs_read',
  'fs_write',
  'bash',
  'read_artifact',
  'write_artifact',
  'deploy_artifact',
  'deploy_workspace',
  'report_task_status',
  'report_task_result',
] as const

export const PERMISSION_IDS = [
  'workspace_read',
  'workspace_write',
  'shell_execute',
  'network_access',
  'dependency_install',
  'external_publish',
] as const

export const ACTION_IDS = [
  'delete_file',
  'move_file',
  'database_migration',
  'deploy',
  'external_publish',
  'security_policy_change',
] as const

export type CapabilityId = (typeof CAPABILITY_IDS)[number]
export type RequestedToolId = (typeof REQUESTED_TOOL_IDS)[number]
export type PermissionId = (typeof PERMISSION_IDS)[number]
export type ActionId = (typeof ACTION_IDS)[number]

const CAPABILITIES = new Set<string>(CAPABILITY_IDS)
const TOOLS = new Set<string>(REQUESTED_TOOL_IDS)
const PERMISSIONS = new Set<string>(PERMISSION_IDS)
const ACTIONS = new Set<string>(ACTION_IDS)

export interface RegistryNormalizationResult<T extends string> {
  known: T[]
  unknown: string[]
}

function normalizeIds<T extends string>(
  values: string[] | undefined,
  allowed: Set<string>,
): RegistryNormalizationResult<T> {
  const known: T[] = []
  const unknown: string[] = []
  for (const value of values ?? []) {
    const trimmed = value.trim()
    if (!trimmed) continue
    if (!allowed.has(trimmed)) {
      if (!unknown.includes(trimmed)) unknown.push(trimmed)
      continue
    }
    if (!known.includes(trimmed as T)) known.push(trimmed as T)
  }
  return { known, unknown }
}

export function normalizeCapabilityIds(
  values: string[] | undefined,
): RegistryNormalizationResult<CapabilityId> {
  return normalizeIds<CapabilityId>(values, CAPABILITIES)
}

export function normalizeRequestedToolIds(
  values: string[] | undefined,
): RegistryNormalizationResult<RequestedToolId> {
  return normalizeIds<RequestedToolId>(values, TOOLS)
}

export function normalizePermissionIds(
  values: string[] | undefined,
): RegistryNormalizationResult<PermissionId> {
  return normalizeIds<PermissionId>(values, PERMISSIONS)
}

export function normalizeActionIds(
  values: string[] | undefined,
): RegistryNormalizationResult<ActionId> {
  return normalizeIds<ActionId>(values, ACTIONS)
}
```

- [x] **Step 4: Add shared type contracts**

Modify `src/shared/types.ts` by adding these exports near the dispatch plan section:

```ts
export type AgentReportType = 'progress' | 'blocked' | 'handoff_requested'

export type DispatchTaskState =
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

export type BlockerType =
  | 'dependency'
  | 'user_input'
  | 'approval'
  | 'missing_capability'
  | 'missing_tool'
  | 'external_condition'
  | 'unrecoverable'

export type RiskLevel = 'low' | 'medium' | 'high'

export interface TaskEvidence {
  type: 'command' | 'file' | 'artifact' | 'note'
  label: string
  command?: string
  path?: string
  artifactId?: string
  passed?: boolean
}

export interface RiskReason {
  code: string
  message: string
  weight?: number
}

export interface AgentHandoffToolInput {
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

export interface AgentHandoffRequest extends AgentHandoffToolInput {
  id: string
  sourceTaskId: string
  parentRunId: string
  fromAgentId: string
  lineage: string[]
  handoffDepth: number
  requestKey: string
  dispatchKey?: string
}

export interface AgentTaskStatusToolReport {
  type: AgentReportType
  summary: string
  blockerType?: BlockerType
  blockers?: string[]
  completed?: string[]
  pending?: string[]
  changedFiles?: string[]
  artifactIds?: string[]
  evidence?: TaskEvidence[]
  handoff?: AgentHandoffToolInput
}

export interface AgentTaskStatusReport extends Omit<AgentTaskStatusToolReport, 'handoff'> {
  handoff?: AgentHandoffRequest
}

export interface HandoffDecision {
  requestId: string
  resolvedToAgentId: string | null
  decision: 'auto_approved' | 'pending_approval' | 'rejected'
  systemRiskLevel: RiskLevel
  systemRiskReasons: RiskReason[]
}

export interface PendingHandoff {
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

- [x] **Step 5: Add typed task event union**

Add this after the `PendingHandoff` interface in `src/shared/types.ts`:

```ts
export type TaskEventActorType = 'system' | 'agent' | 'user' | 'orchestrator'

export interface TaskEventBase {
  id: string
  conversationId: string
  dispatchTaskRowId: string
  runId: string
  taskId: string
  agentId?: string
  sequence: number
  eventOrdinal: number
  schemaVersion: 1
  actorType: TaskEventActorType
  actorId?: string
  correlationId: string
  causationId?: string
  idempotencyKey?: string
  createdAt: number
}

export interface TaskEventPayloadMap {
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

export type TaskEvent = {
  [K in keyof TaskEventPayloadMap]: TaskEventBase & { type: K; payload: TaskEventPayloadMap[K] }
}[keyof TaskEventPayloadMap]
```

- [x] **Step 6: Extend StreamEvent union**

Add these variants to the `StreamEvent` union in `src/shared/types.ts`:

```ts
export interface StreamEventBase {
  timestamp: number
  conversationId: string
}

export type StreamEvent =
  | (StreamEventBase & { type: 'task.event'; event: TaskEvent })
  | (StreamEventBase & { type: 'handoff.pending'; pendingHandoff: PendingHandoff })
  | (StreamEventBase & { type: 'handoff.resolved'; pendingId?: string; dispatchedTaskId?: string; status: 'approved' | 'rejected' | 'dispatched' })
  | (StreamEventBase & { type: 'dispatch.task_queued'; dispatchTaskRowId: string; taskId: string })
```

- [x] **Step 7: Run tests and typecheck**

Run:

```powershell
pnpm exec vitest run src/server/capability-registry.test.ts
pnpm typecheck
```

Expected: capability registry tests PASS. `pnpm typecheck` may fail only where code has not yet been updated to handle new StreamEvent variants; fix type exhaustiveness by adding ignored cases in reducers if needed.

- [x] **Step 8: Commit contracts**

Run:

```powershell
git add src/shared/types.ts src/server/capability-registry.ts src/server/capability-registry.test.ts
git commit -m "feat(orchestrator): add native handoff shared contracts"
```

Expected: one contracts commit.

---

## Task 3: SQLite Tables And Bootstrap DDL

**Files:**
- Modify: `src/db/schema.ts`
- Modify: `src/db/bootstrap.ts`
- Modify: `specs/08-db-schema.md`
- Test: `src/db/bootstrap.test.ts`

- [x] **Step 1: Add schema tables**

Modify `src/db/schema.ts` after `agentRuns`:

```ts
import { uniqueIndex } from 'drizzle-orm/sqlite-core'
import type {
  AgentHandoffRequest,
  DispatchPlanItem,
  DispatchTaskState,
  PendingHandoff,
  RiskLevel,
  RiskReason,
  TaskEvent,
} from '@/shared/types'
```

Add:

```ts
export const dispatchTasks = sqliteTable(
  'dispatch_tasks',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    parentRunId: text('parent_run_id').notNull(),
    childRunId: text('child_run_id'),
    taskId: text('task_id').notNull(),
    agentId: text('agent_id').references(() => agents.id),
    planItem: text('plan_item', { mode: 'json' }).$type<DispatchPlanItem>().notNull(),
    currentState: text('current_state').$type<DispatchTaskState>().notNull(),
    stateVersion: integer('state_version').notNull().default(0),
    lastEventSequence: integer('last_event_sequence').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    index('idx_dispatch_tasks_conv').on(t.conversationId),
    index('idx_dispatch_tasks_parent').on(t.parentRunId),
    uniqueIndex('uq_dispatch_tasks_parent_task').on(t.parentRunId, t.taskId),
  ],
)

export const taskEvents = sqliteTable(
  'task_events',
  {
    eventOrdinal: integer('event_ordinal').primaryKey({ autoIncrement: true }),
    id: text('id').notNull().unique(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    dispatchTaskRowId: text('dispatch_task_row_id')
      .notNull()
      .references(() => dispatchTasks.id, { onDelete: 'cascade' }),
    runId: text('run_id').notNull(),
    taskId: text('task_id').notNull(),
    agentId: text('agent_id').references(() => agents.id),
    sequence: integer('sequence').notNull(),
    schemaVersion: integer('schema_version').notNull(),
    type: text('type').notNull(),
    actorType: text('actor_type').notNull(),
    actorId: text('actor_id'),
    correlationId: text('correlation_id').notNull(),
    causationId: text('causation_id'),
    idempotencyKey: text('idempotency_key'),
    payload: text('payload', { mode: 'json' }).$type<TaskEvent['payload']>().notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_task_events_task_sequence').on(t.dispatchTaskRowId, t.sequence),
    uniqueIndex('uq_task_events_task_idempotency')
      .on(t.dispatchTaskRowId, t.idempotencyKey)
      .where(isNotNull(t.idempotencyKey)),
    index('idx_task_events_conv_created').on(t.conversationId, t.createdAt),
    index('idx_task_events_conv_ordinal').on(t.conversationId, t.eventOrdinal),
  ],
)

export const pendingHandoffs = sqliteTable(
  'pending_handoffs',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    parentRunId: text('parent_run_id').notNull(),
    sourceTaskId: text('source_task_id').notNull(),
    fromAgentId: text('from_agent_id').notNull().references(() => agents.id),
    suggestedToAgentId: text('suggested_to_agent_id').references(() => agents.id),
    resolvedToAgentId: text('resolved_to_agent_id').references(() => agents.id),
    originalRequest: text('original_request', { mode: 'json' }).$type<AgentHandoffRequest>().notNull(),
    editableDraft: text('editable_draft', { mode: 'json' }).$type<PendingHandoff['editableDraft']>().notNull(),
    agentSuggestedRisk: text('agent_suggested_risk').$type<PendingHandoff['agentSuggestedRisk']>(),
    systemRiskLevel: text('system_risk_level').$type<RiskLevel>().notNull(),
    systemRiskReasons: text('system_risk_reasons', { mode: 'json' }).$type<RiskReason[]>().notNull(),
    lineage: text('lineage', { mode: 'json' }).$type<string[]>().notNull(),
    handoffDepth: integer('handoff_depth').notNull(),
    requestKey: text('request_key').notNull(),
    dispatchKey: text('dispatch_key'),
    requestedEventId: text('requested_event_id').notNull(),
    pendingApprovalEventId: text('pending_approval_event_id'),
    status: text('status', { enum: ['pending', 'approved', 'rejected', 'dispatched'] }).notNull(),
    version: integer('version').notNull().default(0),
    resolvedBy: text('resolved_by'),
    dispatchedTaskId: text('dispatched_task_id'),
    dispatchAttemptedAt: integer('dispatch_attempted_at'),
    createdAt: integer('created_at').notNull(),
    resolvedAt: integer('resolved_at'),
  },
  (t) => [
    index('idx_pending_handoffs_conv_status').on(t.conversationId, t.status),
    uniqueIndex('uq_pending_handoffs_request_key').on(t.requestKey),
    uniqueIndex('uq_pending_handoffs_dispatch_key').on(t.dispatchKey),
  ],
)
```

For SQLite partial uniqueness, use raw bootstrap DDL for nullable idempotency and dispatch keys. If Drizzle cannot express partial indexes in the current version, keep the Drizzle unique index only where it is semantically safe and document the partial raw DDL as the enforcement source.

Export row types:

```ts
export type DispatchTaskRow = typeof dispatchTasks.$inferSelect
export type DispatchTaskInsert = typeof dispatchTasks.$inferInsert
export type TaskEventRow = typeof taskEvents.$inferSelect
export type TaskEventInsert = typeof taskEvents.$inferInsert
export type PendingHandoffRow = typeof pendingHandoffs.$inferSelect
export type PendingHandoffInsert = typeof pendingHandoffs.$inferInsert
```

- [x] **Step 2: Add bootstrap DDL**

Modify `src/db/bootstrap.ts` by adding DDL entries after `agent_runs`:

```ts
`CREATE TABLE IF NOT EXISTS dispatch_tasks (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  parent_run_id TEXT NOT NULL,
  child_run_id TEXT,
  task_id TEXT NOT NULL,
  agent_id TEXT REFERENCES agents(id),
  plan_item TEXT NOT NULL,
  current_state TEXT NOT NULL,
  state_version INTEGER NOT NULL DEFAULT 0,
  last_event_sequence INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
)`,
`CREATE INDEX IF NOT EXISTS idx_dispatch_tasks_conv ON dispatch_tasks(conversation_id)`,
`CREATE INDEX IF NOT EXISTS idx_dispatch_tasks_parent ON dispatch_tasks(parent_run_id)`,
`CREATE UNIQUE INDEX IF NOT EXISTS uq_dispatch_tasks_parent_task ON dispatch_tasks(parent_run_id, task_id)`,
`CREATE TABLE IF NOT EXISTS task_events (
  event_ordinal INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  dispatch_task_row_id TEXT NOT NULL REFERENCES dispatch_tasks(id) ON DELETE CASCADE,
  run_id TEXT NOT NULL,
  task_id TEXT NOT NULL,
  agent_id TEXT REFERENCES agents(id),
  sequence INTEGER NOT NULL,
  schema_version INTEGER NOT NULL,
  type TEXT NOT NULL,
  actor_type TEXT NOT NULL,
  actor_id TEXT,
  correlation_id TEXT NOT NULL,
  causation_id TEXT,
  idempotency_key TEXT,
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL
)`,
`CREATE UNIQUE INDEX IF NOT EXISTS uq_task_events_task_sequence ON task_events(dispatch_task_row_id, sequence)`,
`CREATE UNIQUE INDEX IF NOT EXISTS uq_task_events_task_idempotency ON task_events(dispatch_task_row_id, idempotency_key) WHERE idempotency_key IS NOT NULL`,
`CREATE INDEX IF NOT EXISTS idx_task_events_conv_created ON task_events(conversation_id, created_at)`,
`CREATE INDEX IF NOT EXISTS idx_task_events_conv_ordinal ON task_events(conversation_id, event_ordinal)`,
`CREATE TABLE IF NOT EXISTS pending_handoffs (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  parent_run_id TEXT NOT NULL,
  source_task_id TEXT NOT NULL,
  from_agent_id TEXT NOT NULL REFERENCES agents(id),
  suggested_to_agent_id TEXT REFERENCES agents(id),
  resolved_to_agent_id TEXT REFERENCES agents(id),
  original_request TEXT NOT NULL,
  editable_draft TEXT NOT NULL,
  agent_suggested_risk TEXT,
  system_risk_level TEXT NOT NULL,
  system_risk_reasons TEXT NOT NULL,
  lineage TEXT NOT NULL,
  handoff_depth INTEGER NOT NULL,
  request_key TEXT NOT NULL,
  dispatch_key TEXT,
  requested_event_id TEXT NOT NULL,
  pending_approval_event_id TEXT,
  status TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 0,
  resolved_by TEXT,
  dispatched_task_id TEXT,
  dispatch_attempted_at INTEGER,
  created_at INTEGER NOT NULL,
  resolved_at INTEGER
)`,
`CREATE INDEX IF NOT EXISTS idx_pending_handoffs_conv_status ON pending_handoffs(conversation_id, status)`,
`CREATE UNIQUE INDEX IF NOT EXISTS uq_pending_handoffs_request_key ON pending_handoffs(request_key)`,
`CREATE UNIQUE INDEX IF NOT EXISTS uq_pending_handoffs_dispatch_key ON pending_handoffs(dispatch_key) WHERE dispatch_key IS NOT NULL`,
```

- [x] **Step 3: Add bootstrap smoke test**

Append this test to `src/db/bootstrap.test.ts` or create the file if it does not exist:

```ts
import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'

import { bootstrapDatabaseForTest } from './bootstrap-test-utils'

describe('database bootstrap multi-agent fusion tables', () => {
  it('creates dispatch, task event, and pending handoff tables', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabaseForTest(sqlite)

    const rows = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all() as { name: string }[]

    expect(rows.map((row) => row.name)).toContain('dispatch_tasks')
    expect(rows.map((row) => row.name)).toContain('task_events')
    expect(rows.map((row) => row.name)).toContain('pending_handoffs')
  })
})
```

If `bootstrap-test-utils` does not exist, export a test-only helper from `src/db/bootstrap.ts`:

```ts
export function bootstrapDatabaseForTest(sqlite: Database.Database): void {
  ensureSchema(sqlite)
}
```

- [x] **Step 4: Add reusable native handoff test utilities**

Create:

```text
src/test/native-handoff-test-db.ts
src/test/native-handoff-fixtures.ts
src/test/route-test-utils.ts
```

Requirements:

- `createInMemoryAgentHubDb()` must use the same bootstrap/schema path as packaged app startup.
- Fixtures must seed conversations, agents, source dispatch tasks, pending handoffs, and deterministic event ordinals.
- Failure injection must support event insert failures by event type to verify transaction rollback.
- Route test helpers must call actual route handlers with realistic `Request` objects and route params.

- [x] **Step 5: Run database checks**

Run:

```powershell
pnpm exec vitest run src/db/bootstrap.test.ts
pnpm typecheck
```

Expected: tests PASS and typecheck PASS.

- [x] **Step 6: Commit database schema**

Run:

```powershell
git add src/db/schema.ts src/db/bootstrap.ts src/db/bootstrap.test.ts src/test/native-handoff-test-db.ts src/test/native-handoff-fixtures.ts src/test/route-test-utils.ts specs/08-db-schema.md
git commit -m "feat(db): persist dispatch tasks and handoffs"
```

Expected: one database commit.

---

## Task 4: Task Event Service And State Transitions

**Files:**
- Create: `src/server/task-event-service.ts`
- Test: `src/server/task-event-service.test.ts`

- [x] **Step 1: Write failing transition tests**

Create `src/server/task-event-service.test.ts`:

```ts
import { describe, expect, it } from 'vitest'

import { canTransitionDispatchTaskState, nextTaskSequence } from './task-event-service'

describe('task-event-service', () => {
  it('allows assigned to running and running to verifying', () => {
    expect(canTransitionDispatchTaskState('assigned', 'running')).toBe(true)
    expect(canTransitionDispatchTaskState('running', 'verifying')).toBe(true)
  })

  it('rejects completed back to running', () => {
    expect(canTransitionDispatchTaskState('completed', 'running')).toBe(false)
  })

  it('increments event sequence from the task last sequence', () => {
    expect(nextTaskSequence(0)).toBe(1)
    expect(nextTaskSequence(7)).toBe(8)
  })
})
```

- [x] **Step 2: Run failing test**

Run:

```powershell
pnpm exec vitest run src/server/task-event-service.test.ts
```

Expected: FAIL because service file does not exist.

- [x] **Step 3: Implement pure transition helpers**

Create `src/server/task-event-service.ts`:

```ts
import { and, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { newId } from '@/server/ids'
import type { DispatchTaskState, TaskEvent, TaskEventActorType, TaskEventPayloadMap } from '@/shared/types'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

const ALLOWED_TRANSITIONS: Record<DispatchTaskState, DispatchTaskState[]> = {
  queued: ['assigned', 'failed', 'cancelled'],
  assigned: ['running', 'waiting_dependency', 'waiting_input', 'waiting_approval', 'failed', 'cancelled'],
  running: ['waiting_dependency', 'waiting_input', 'waiting_approval', 'verifying', 'handed_off', 'failed', 'cancelled'],
  waiting_dependency: ['queued', 'assigned', 'failed', 'cancelled'],
  waiting_input: ['assigned', 'failed', 'cancelled'],
  waiting_approval: ['assigned', 'waiting_input', 'handed_off', 'failed', 'cancelled'],
  verifying: ['assigned', 'running', 'waiting_dependency', 'waiting_input', 'completed', 'failed', 'cancelled'],
  handed_off: [],
  completed: [],
  failed: [],
  cancelled: [],
}

export function canTransitionDispatchTaskState(
  from: DispatchTaskState,
  to: DispatchTaskState,
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to)
}

export function nextTaskSequence(lastEventSequence: number): number {
  return lastEventSequence + 1
}

export interface AppendTaskEventArgs<K extends keyof TaskEventPayloadMap = keyof TaskEventPayloadMap> {
  dispatchTaskRowId: string
  toState?: DispatchTaskState
  type: K
  payload: TaskEventPayloadMap[K]
  actorType: TaskEventActorType
  actorId?: string
  causationId?: string
  idempotencyKey?: string
}
```

- [x] **Step 4: Implement transactional event append**

Add this to `src/server/task-event-service.ts`:

```ts
export async function appendTaskEvent<K extends keyof TaskEventPayloadMap>(
  args: AppendTaskEventArgs<K>,
): Promise<TaskEvent> {
  return db.transaction((tx) => appendTaskEventInTransaction(tx, args))
}

export async function appendTaskEventInTransaction<K extends keyof TaskEventPayloadMap>(
  tx: Transaction,
  args: AppendTaskEventArgs<K>,
): Promise<TaskEvent> {
    const task = await tx.query.dispatchTasks.findFirst({
      where: eq(schema.dispatchTasks.id, args.dispatchTaskRowId),
    })
    if (!task) throw new Error(`Dispatch task not found: ${args.dispatchTaskRowId}`)

    if (args.toState && !canTransitionDispatchTaskState(task.currentState, args.toState)) {
      throw new Error(`Invalid dispatch task transition: ${task.currentState} -> ${args.toState}`)
    }

    const sequence = nextTaskSequence(task.lastEventSequence)
    const now = Date.now()
    const eventWithoutOrdinal = {
      id: newId('tev'),
      conversationId: task.conversationId,
      dispatchTaskRowId: task.id,
      runId: task.childRunId ?? task.parentRunId,
      taskId: task.taskId,
      ...(task.agentId ? { agentId: task.agentId } : {}),
      sequence,
      schemaVersion: 1,
      type: args.type,
      actorType: args.actorType,
      ...(args.actorId ? { actorId: args.actorId } : {}),
      correlationId: task.parentRunId,
      ...(args.causationId ? { causationId: args.causationId } : {}),
      ...(args.idempotencyKey ? { idempotencyKey: args.idempotencyKey } : {}),
      payload: args.payload,
      createdAt: now,
    }

    const inserted = await tx.insert(schema.taskEvents).values({
      id: eventWithoutOrdinal.id,
      conversationId: eventWithoutOrdinal.conversationId,
      dispatchTaskRowId: eventWithoutOrdinal.dispatchTaskRowId,
      runId: eventWithoutOrdinal.runId,
      taskId: eventWithoutOrdinal.taskId,
      agentId: eventWithoutOrdinal.agentId,
      sequence,
      schemaVersion: 1,
      type: eventWithoutOrdinal.type,
      actorType: eventWithoutOrdinal.actorType,
      actorId: eventWithoutOrdinal.actorId,
      correlationId: eventWithoutOrdinal.correlationId,
      causationId: eventWithoutOrdinal.causationId,
      idempotencyKey: eventWithoutOrdinal.idempotencyKey,
      payload: eventWithoutOrdinal.payload,
      createdAt: now,
    }).returning()
    const event = { ...eventWithoutOrdinal, eventOrdinal: inserted[0].eventOrdinal } as TaskEvent

    const updateResult = await tx
      .update(schema.dispatchTasks)
      .set({
        ...(args.toState ? { currentState: args.toState } : {}),
        lastEventSequence: sequence,
        stateVersion: task.stateVersion + 1,
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.dispatchTasks.id, task.id),
          eq(schema.dispatchTasks.stateVersion, task.stateVersion),
          eq(schema.dispatchTasks.lastEventSequence, task.lastEventSequence),
        ),
      )
    if (updateResult.changes !== 1) throw new Error('Dispatch task CAS update failed')

    return event
}
```

- [x] **Step 5: Run service tests**

Run:

```powershell
pnpm exec vitest run src/server/task-event-service.test.ts
pnpm typecheck
```

Expected: tests PASS and typecheck PASS. If Drizzle transaction typing differs, adapt the callback to the repository's existing transaction pattern while preserving one transaction.

- [x] **Step 6: Commit event service**

Run:

```powershell
git add src/server/task-event-service.ts src/server/task-event-service.test.ts
git commit -m "feat(orchestrator): add task event transition service"
```

Expected: one service commit.

---

## Task 5: Handoff Risk Classifier

**Files:**
- Create: `src/server/handoff-risk.ts`
- Test: `src/server/handoff-risk.test.ts`

- [x] **Step 1: Write failing classifier tests**

Create `src/server/handoff-risk.test.ts`:

```ts
import { describe, expect, it } from 'vitest'

import {
  buildDispatchKey,
  buildRequestKey,
  classifyHandoffRisk,
} from './handoff-risk'
import type { AgentHandoffRequest } from '@/shared/types'

function request(overrides: Partial<AgentHandoffRequest> = {}): AgentHandoffRequest {
  return {
    id: 'hr_1',
    sourceTaskId: 't1',
    parentRunId: 'run_parent',
    fromAgentId: 'ag_frontend',
    suggestedToAgentId: 'ag_reviewer',
    suggestedToAgentMention: '@Reviewer',
    objective: 'Review implementation',
    summary: 'Frontend implementation is ready for review.',
    reason: 'Implementation boundary complete.',
    completed: ['Implemented button state'],
    pending: ['Review visual consistency'],
    acceptanceCriteria: ['No blocking review findings'],
    relevantFiles: ['src/components/button.tsx'],
    changedFiles: ['src/components/button.tsx'],
    artifactIds: [],
    evidence: [{ type: 'command', label: 'typecheck', command: 'pnpm typecheck', passed: true }],
    requiredCapabilities: ['code_review'],
    requestedTools: ['fs_read'],
    requestedPermissions: ['workspace_read'],
    requestedActions: [],
    lineage: ['t1'],
    handoffDepth: 1,
    requestKey: '',
    ...overrides,
  }
}

describe('handoff-risk', () => {
  it('builds stable request keys from original handoff fields', () => {
    const a = request()
    const b = request({ pending: ['  Review visual consistency  '] })
    expect(buildRequestKey(a)).toBe(buildRequestKey(b))
  })

  it('builds dispatch keys from edited final content', () => {
    const key = buildDispatchKey(request(), {
      resolvedToAgentId: 'ag_reviewer',
      pending: ['Review visual consistency'],
      acceptanceCriteria: ['No blocking review findings'],
    })
    expect(key).toContain('handoff:')
  })

  it('classifies external publish as high risk', () => {
    const result = classifyHandoffRisk(
      request({ requestedPermissions: ['external_publish'] }),
      { autoDispatchEnabled: true, allowedAutoDispatchKinds: ['read_only'] },
    )
    expect(result.systemRiskLevel).toBe('high')
    expect(result.decision).toBe('pending_approval')
  })

  it('classifies read-only review as low risk but respects feature flag', () => {
    const result = classifyHandoffRisk(request(), {
      autoDispatchEnabled: false,
      allowedAutoDispatchKinds: ['read_only'],
    })
    expect(result.systemRiskLevel).toBe('low')
    expect(result.decision).toBe('pending_approval')
  })
})
```

- [x] **Step 2: Run failing test**

Run:

```powershell
pnpm exec vitest run src/server/handoff-risk.test.ts
```

Expected: FAIL because classifier file does not exist.

- [x] **Step 3: Implement key builders and classifier**

Create `src/server/handoff-risk.ts`:

```ts
import { createHash } from 'node:crypto'

import type { AgentHandoffRequest, HandoffDecision, PendingHandoff, RiskReason } from '@/shared/types'

export interface RiskClassifierOptions {
  autoDispatchEnabled: boolean
  allowedAutoDispatchKinds: Array<'read_only' | 'artifact_only'>
  hasFileConflict?: boolean
  hasCrossWorkspaceTarget?: boolean
  hasCrossConversationTarget?: boolean
  hasAmbiguousTarget?: boolean
  hasFailedEvidence?: boolean
  hasUpstreamBlockers?: boolean
  hasMissingTargetPaths?: boolean
  hasMajorPhaseBoundary?: boolean
  modifiesExistingFiles?: boolean
  missingCapabilities?: string[]
  unknownRegistryValues?: string[]
  duplicateRequest?: boolean
  maxHandoffDepth?: number
}

function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

function stableHash(parts: unknown[]): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 24)
}

export function buildRequestKey(request: AgentHandoffRequest): string {
  return `handoff:${stableHash([
    request.parentRunId,
    request.sourceTaskId,
    request.pending.map(normalizeText),
    request.suggestedToAgentId,
    request.relevantFiles.map(normalizeText).sort(),
  ])}`
}

export function buildDispatchKey(
  request: AgentHandoffRequest,
  draft: Pick<PendingHandoff['editableDraft'], 'resolvedToAgentId' | 'pending' | 'acceptanceCriteria'>,
): string {
  return `handoff:${stableHash([
    request.parentRunId,
    request.sourceTaskId,
    draft.pending.map(normalizeText),
    draft.resolvedToAgentId,
    draft.acceptanceCriteria.map(normalizeText),
    request.relevantFiles.map(normalizeText).sort(),
  ])}`
}

const HARD_HIGH_RISK_VALUES = new Set([
  'delete_file',
  'move_file',
  'dependency_install',
  'database_migration',
  'deploy',
  'external_publish',
  'security_policy_change',
  'cross_workspace',
  'cross_conversation',
  'deploy_artifact',
  'deploy_workspace',
])

const MEDIUM_RISK_TOOLS = new Set(['fs_write', 'bash'])

function hasHardHighRisk(request: AgentHandoffRequest, options: RiskClassifierOptions): boolean {
  return (
    request.requestedPermissions.some((permission) => HARD_HIGH_RISK_VALUES.has(permission)) ||
    request.requestedTools.some((tool) => HARD_HIGH_RISK_VALUES.has(tool)) ||
    request.requestedActions.some((action) => HARD_HIGH_RISK_VALUES.has(action)) ||
    Boolean(options.hasCrossWorkspaceTarget || options.hasCrossConversationTarget)
  )
}

export function classifyHandoffRisk(
  request: AgentHandoffRequest,
  options: RiskClassifierOptions,
): HandoffDecision {
  const reasons: RiskReason[] = []
  let score = 0

  for (const permission of request.requestedPermissions) {
    if (HARD_HIGH_RISK_VALUES.has(permission)) {
      reasons.push({ code: `permission.${permission}`, message: `Requested permission: ${permission}`, weight: 5 })
      score += 5
    }
  }

  for (const tool of request.requestedTools) {
    if (HARD_HIGH_RISK_VALUES.has(tool)) {
      reasons.push({ code: `tool.${tool}`, message: `Requested high-risk tool: ${tool}`, weight: 5 })
      score += 5
    } else if (MEDIUM_RISK_TOOLS.has(tool)) {
      reasons.push({ code: `tool.${tool}`, message: `Requested write-capable tool: ${tool}`, weight: 2 })
      score += 2
    }
  }

  for (const action of request.requestedActions) {
    if (HARD_HIGH_RISK_VALUES.has(action)) {
      reasons.push({ code: `action.${action}`, message: `Requested high-risk action: ${action}`, weight: 5 })
      score += 5
    }
  }

  if (options.hasFileConflict) {
    reasons.push({ code: 'file_conflict', message: 'Parallel task may touch the same file', weight: 4 })
    score += 4
  }
  if (options.hasCrossWorkspaceTarget) {
    reasons.push({ code: 'cross_workspace', message: 'Handoff target crosses workspace boundary', weight: 5 })
    score += 5
  }
  if (options.hasCrossConversationTarget) {
    reasons.push({ code: 'cross_conversation', message: 'Handoff target crosses conversation boundary', weight: 5 })
    score += 5
  }
  if (options.hasFailedEvidence) {
    reasons.push({ code: 'failed_evidence', message: 'Upstream evidence includes a failed check', weight: 4 })
    score += 4
  }
  if (options.hasUpstreamBlockers) {
    reasons.push({ code: 'upstream_blockers', message: 'Source task reported unresolved blockers', weight: 3 })
    score += 3
  }
  if (options.hasMissingTargetPaths) {
    reasons.push({ code: 'target_paths_missing', message: 'Target paths were not declared for the handoff', weight: 3 })
    score += 3
  }
  if (options.hasMajorPhaseBoundary) {
    reasons.push({ code: 'major_phase_boundary', message: 'Handoff crosses a major implementation phase', weight: 2 })
    score += 2
  }
  if (options.modifiesExistingFiles) {
    reasons.push({ code: 'existing_file_modification', message: 'Handoff continues work on existing files', weight: 2 })
    score += 2
  }
  if (options.duplicateRequest) {
    reasons.push({ code: 'duplicate_handoff', message: 'Same handoff request was already seen', weight: 4 })
    score += 4
  }
  if ((options.missingCapabilities ?? []).length > 0) {
    reasons.push({
      code: 'missing_capability',
      message: `Missing capabilities: ${options.missingCapabilities!.join(', ')}`,
      weight: 3,
    })
    score += 3
  }
  for (const value of options.unknownRegistryValues ?? []) {
    reasons.push({ code: 'unknown_registry_value', message: `Unknown registry value: ${value}`, weight: 3 })
    score += 3
  }
  if (options.hasAmbiguousTarget || !request.suggestedToAgentId) {
    reasons.push({ code: 'target_not_resolved', message: 'Handoff target is missing or ambiguous', weight: 5 })
    score += 5
  }
  if (request.handoffDepth >= (options.maxHandoffDepth ?? 3)) {
    reasons.push({ code: 'handoff_depth', message: 'Handoff depth limit reached', weight: 5 })
    score += 5
  }

  const systemRiskLevel = hasHardHighRisk(request, options) || score >= 5 ? 'high' : score >= 2 ? 'medium' : 'low'
  const isReadOnlyAllowed = options.allowedAutoDispatchKinds.includes('read_only')
  const isArtifactOnlyAllowed =
    options.allowedAutoDispatchKinds.includes('artifact_only') &&
    request.requestedTools.every((tool) => tool === 'read_artifact' || tool === 'write_artifact')
  const canAutoDispatch =
    options.autoDispatchEnabled &&
    systemRiskLevel === 'low' &&
    Boolean(request.suggestedToAgentId) &&
    !options.hasAmbiguousTarget &&
    !options.hasCrossWorkspaceTarget &&
    !options.hasCrossConversationTarget &&
    request.requestedPermissions.every((permission) => permission === 'workspace_read') &&
    ((isReadOnlyAllowed &&
      request.requestedTools.every((tool) => tool === 'fs_read' || tool === 'fs_list' || tool === 'read_artifact')) ||
      isArtifactOnlyAllowed)

  return {
    requestId: request.id,
    resolvedToAgentId: canAutoDispatch ? request.suggestedToAgentId : null,
    decision: canAutoDispatch ? 'auto_approved' : 'pending_approval',
    systemRiskLevel,
    systemRiskReasons: reasons,
  }
}
```

- [x] **Step 4: Run classifier tests**

Run:

```powershell
pnpm exec vitest run src/server/handoff-risk.test.ts
pnpm typecheck
```

Expected: tests PASS and typecheck PASS.

- [x] **Step 5: Commit classifier**

Run:

```powershell
git add src/server/handoff-risk.ts src/server/handoff-risk.test.ts
git commit -m "feat(orchestrator): classify handoff risk deterministically"
```

Expected: one classifier commit.

---

## Task 6: `report_task_status` Tool

**Files:**
- Create: `src/server/task-status-report.ts`
- Create: `src/server/tools/report-task-status.ts`
- Modify: `src/server/tools/registry.ts`
- Test: `src/server/task-status-report.test.ts`

- [x] **Step 1: Write failing normalization tests**

Create `src/server/task-status-report.test.ts`:

```ts
import { describe, expect, it } from 'vitest'

import { normalizeTaskStatusReport, ReportTaskStatusArgsSchema } from './task-status-report'

describe('task-status-report', () => {
  it('normalizes progress reports', () => {
    const parsed = ReportTaskStatusArgsSchema.parse({
      type: 'progress',
      summary: '  Half done  ',
      completed: ['  Read files  '],
    })
    expect(normalizeTaskStatusReport(parsed)).toEqual({
      type: 'progress',
      summary: 'Half done',
      completed: ['Read files'],
    })
  })

  it('requires handoff package for handoff reports', () => {
    const parsed = ReportTaskStatusArgsSchema.safeParse({
      type: 'handoff_requested',
      summary: 'Please review',
    })
    expect(parsed.success).toBe(false)
  })

  it('accepts blocked with blocker type', () => {
    const parsed = ReportTaskStatusArgsSchema.parse({
      type: 'blocked',
      blockerType: 'user_input',
      summary: 'Need a platform choice',
      blockers: ['Choose iOS or Android'],
    })
    expect(normalizeTaskStatusReport(parsed).blockerType).toBe('user_input')
  })
})
```

- [x] **Step 2: Run failing test**

Run:

```powershell
pnpm exec vitest run src/server/task-status-report.test.ts
```

Expected: FAIL because report schema file does not exist.

- [x] **Step 3: Implement report schema**

Create `src/server/task-status-report.ts`:

```ts
import { z } from 'zod'

import type { AgentTaskStatusToolReport } from '@/shared/types'

export const REPORT_TASK_STATUS_TOOL_NAME = 'report_task_status'

const TaskEvidenceSchema = z.object({
  type: z.enum(['command', 'file', 'artifact', 'note']),
  label: z.string().min(1),
  command: z.string().optional(),
  path: z.string().optional(),
  artifactId: z.string().optional(),
  passed: z.boolean().optional(),
})

const AgentHandoffToolInputSchema = z.object({
  suggestedToAgentId: z.string().nullable().optional(),
  suggestedToAgentMention: z.string().optional(),
  objective: z.string().min(1),
  summary: z.string().min(1),
  reason: z.string().min(1),
  completed: z.array(z.string().min(1)),
  pending: z.array(z.string().min(1)),
  acceptanceCriteria: z.array(z.string().min(1)),
  relevantFiles: z.array(z.string().min(1)).default([]),
  changedFiles: z.array(z.string().min(1)).default([]),
  artifactIds: z.array(z.string().min(1)).default([]),
  evidence: z.array(TaskEvidenceSchema).default([]),
  requiredCapabilities: z.array(z.string().min(1)).default([]),
  requestedTools: z.array(z.string().min(1)).default([]),
  requestedPermissions: z.array(z.string().min(1)).default([]),
  requestedActions: z.array(z.string().min(1)).default([]),
  agentSuggestedRisk: z.enum(['low', 'medium', 'high']).optional(),
})

export const ReportTaskStatusArgsSchema = z
  .object({
    type: z.enum(['progress', 'blocked', 'handoff_requested']),
    summary: z.string().min(1),
    blockerType: z
      .enum([
        'dependency',
        'user_input',
        'approval',
        'missing_capability',
        'missing_tool',
        'external_condition',
        'unrecoverable',
      ])
      .optional(),
    blockers: z.array(z.string().min(1)).optional(),
    completed: z.array(z.string().min(1)).optional(),
    pending: z.array(z.string().min(1)).optional(),
    changedFiles: z.array(z.string().min(1)).optional(),
    artifactIds: z.array(z.string().min(1)).optional(),
    evidence: z.array(TaskEvidenceSchema).optional(),
    handoff: AgentHandoffToolInputSchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.type === 'blocked' && !value.blockerType) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['blockerType'],
        message: 'blockerType is required when type is blocked',
      })
    }
    if (value.type === 'handoff_requested' && !value.handoff) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['handoff'],
        message: 'handoff is required when type is handoff_requested',
      })
    } else if (
      value.type === 'handoff_requested' &&
      value.handoff &&
      !value.handoff.suggestedToAgentId &&
      !value.handoff.suggestedToAgentMention
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['handoff'],
        message: 'handoff target is required',
      })
    }
  })

export type ParsedTaskStatusReport = z.infer<typeof ReportTaskStatusArgsSchema>

function cleanList(values: string[] | undefined): string[] | undefined {
  const out = values?.map((value) => value.trim()).filter(Boolean)
  return out && out.length > 0 ? out : undefined
}

export function normalizeTaskStatusReport(data: ParsedTaskStatusReport): AgentTaskStatusToolReport {
  return {
    type: data.type,
    summary: data.summary.trim(),
    ...(data.blockerType ? { blockerType: data.blockerType } : {}),
    ...(cleanList(data.blockers) ? { blockers: cleanList(data.blockers) } : {}),
    ...(cleanList(data.completed) ? { completed: cleanList(data.completed) } : {}),
    ...(cleanList(data.pending) ? { pending: cleanList(data.pending) } : {}),
    ...(cleanList(data.changedFiles) ? { changedFiles: cleanList(data.changedFiles) } : {}),
    ...(cleanList(data.artifactIds) ? { artifactIds: cleanList(data.artifactIds) } : {}),
    ...(data.evidence && data.evidence.length > 0 ? { evidence: data.evidence } : {}),
    ...(data.handoff ? { handoff: data.handoff } : {}),
  }
}
```

- [x] **Step 4: Implement tool**

Create `src/server/tools/report-task-status.ts`:

```ts
import {
  normalizeTaskStatusReport,
  REPORT_TASK_STATUS_TOOL_NAME,
  ReportTaskStatusArgsSchema,
} from '@/server/task-status-report'

import type { ToolDef } from './types'

export const reportTaskStatusTool: ToolDef = {
  name: REPORT_TASK_STATUS_TOOL_NAME,
  description:
    'Report non-final progress for the current AgentHub sub-task. Use progress for visible milestones, blocked for blockers, and handoff_requested when explicitly handing remaining work to an @mentioned agent. Do not use this for final completion; use report_task_result at the end.',
  parameters: {
    type: 'object',
    required: ['type', 'summary'],
    properties: {
      type: {
        type: 'string',
        enum: ['progress', 'blocked', 'handoff_requested'],
      },
      summary: { type: 'string' },
      blockerType: {
        type: 'string',
        enum: [
          'dependency',
          'user_input',
          'approval',
          'missing_capability',
          'missing_tool',
          'external_condition',
          'unrecoverable',
        ],
      },
      blockers: { type: 'array', items: { type: 'string' } },
      completed: { type: 'array', items: { type: 'string' } },
      pending: { type: 'array', items: { type: 'string' } },
      changedFiles: { type: 'array', items: { type: 'string' } },
      artifactIds: { type: 'array', items: { type: 'string' } },
      evidence: { type: 'array', items: { type: 'object' } },
      handoff: { type: 'object' },
    },
  },
  async handler(args) {
    const parsed = ReportTaskStatusArgsSchema.safeParse(args)
    if (!parsed.success) {
      return { ok: false, error: `Invalid task status report: ${parsed.error.message}` }
    }
    return { ok: true, value: normalizeTaskStatusReport(parsed.data) }
  },
}
```

- [x] **Step 5: Register tool**

Modify `src/server/tools/registry.ts`:

```ts
import { reportTaskStatusTool } from './report-task-status'
```

Register it before `reportTaskResultTool`:

```ts
reg.register(reportTaskStatusTool)
reg.register(reportTaskResultTool)
```

- [x] **Step 6: Run tool tests**

Run:

```powershell
pnpm exec vitest run src/server/task-status-report.test.ts
pnpm typecheck
```

Expected: tests PASS and typecheck PASS.

- [x] **Step 7: Commit status tool**

Run:

```powershell
git add src/server/task-status-report.ts src/server/task-status-report.test.ts src/server/tools/report-task-status.ts src/server/tools/registry.ts specs/07-tools.md
git commit -m "feat(tools): add task status reporting"
```

Expected: one tool commit.

---

## Task 7: Pending Handoff Transaction Service

**Files:**
- Create: `src/server/pending-handoff-service.ts`
- Test: `src/server/pending-handoff-service.test.ts`

- [x] **Step 1: Write service tests for idempotent approval**

Create `src/server/pending-handoff-service.test.ts`:

```ts
import { describe, expect, it } from 'vitest'

import { buildPendingHandoffDraft, ensurePendingHandoffCanResolve } from './pending-handoff-service'

describe('pending-handoff-service', () => {
  it('builds editable draft from original request', () => {
    const draft = buildPendingHandoffDraft({
      suggestedToAgentId: 'ag_reviewer',
      pending: ['Review output'],
      acceptanceCriteria: ['No blockers'],
    })
    expect(draft).toEqual({
      resolvedToAgentId: 'ag_reviewer',
      pending: ['Review output'],
      acceptanceCriteria: ['No blockers'],
      instructions: '',
    })
  })

  it('rejects resolving a non-pending handoff', () => {
    expect(() =>
      ensurePendingHandoffCanResolve({ status: 'dispatched', version: 1 }, 1),
    ).toThrow('Pending handoff is not pending')
  })

  it('rejects stale versions', () => {
    expect(() =>
      ensurePendingHandoffCanResolve({ status: 'pending', version: 2 }, 1),
    ).toThrow('Pending handoff version mismatch')
  })

  it('approves handoff atomically with downstream task and lifecycle events using in-memory sqlite', async () => {
    const db = createInMemoryAgentHubDb()
    const service = createPendingHandoffService({ db, eventPublisher: fakeEventPublisher(), scheduler: fakeSchedulerQueue() })
    const fixture = await seedPendingHandoffFixture(db)
    await service.approveAndDispatchPendingHandoff({
      conversationId: fixture.conversationId,
      pendingHandoffId: fixture.pendingHandoffId,
      expectedVersion: 0,
      resolvedToAgentId: fixture.targetAgentId,
      editedDraft: fixture.editableDraft,
      resolvedBy: 'user',
    })
    expect(await countRows(db, 'dispatch_tasks')).toBe(2)
    expect(await countEvents(db, ['handoff_approved', 'handoff_dispatched'])).toBe(2)
  })

  it('rolls back pending update and downstream task when event insert fails', async () => {
    const db = createInMemoryAgentHubDb({ failOnEventType: 'handoff_dispatched' })
    const service = createPendingHandoffService({ db, eventPublisher: fakeEventPublisher(), scheduler: fakeSchedulerQueue() })
    const fixture = await seedPendingHandoffFixture(db)
    await expect(service.approveAndDispatchPendingHandoff({ ...fixture.approvalArgs })).rejects.toThrow()
    expect(await readPendingHandoff(db, fixture.pendingHandoffId)).toMatchObject({ status: 'pending', dispatchedTaskId: null })
    expect(await countRows(db, 'dispatch_tasks')).toBe(1)
  })

  it('rejects duplicate same-version approval with 409 conflict semantics', async () => {
    const db = createInMemoryAgentHubDb()
    const service = createPendingHandoffService({ db, eventPublisher: fakeEventPublisher(), scheduler: fakeSchedulerQueue() })
    const fixture = await seedPendingHandoffFixture(db)
    await service.approveAndDispatchPendingHandoff(fixture.approvalArgs)
    await expect(service.approveAndDispatchPendingHandoff(fixture.approvalArgs)).rejects.toBeInstanceOf(PendingHandoffVersionConflictError)
    expect(await countRows(db, 'dispatch_tasks')).toBe(2)
  })
})
```

- [x] **Step 2: Run failing test**

Run:

```powershell
pnpm exec vitest run src/server/pending-handoff-service.test.ts
```

Expected: FAIL because service file does not exist.

- [x] **Step 3: Implement pure helpers**

Create `src/server/pending-handoff-service.ts`:

```ts
import { and, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { newId } from '@/server/ids'
import { appendTaskEventInTransaction } from '@/server/task-event-service'
import { buildDispatchKey, classifyHandoffRisk } from '@/server/handoff-risk'
import type { AgentHandoffRequest, DispatchPlanItem, HandoffDecision, PendingHandoff } from '@/shared/types'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]
export interface PendingHandoffServiceDeps {
  db: DatabaseClient
  eventPublisher: EventPublisher
  scheduler: SchedulerQueue
}

export class PendingHandoffNotFoundError extends Error {}
export class PendingHandoffVersionConflictError extends Error {}
export class ConversationMismatchError extends Error {}

export function buildPendingHandoffDraft(input: {
  suggestedToAgentId: string | null
  pending: string[]
  acceptanceCriteria: string[]
}): PendingHandoff['editableDraft'] {
  return {
    resolvedToAgentId: input.suggestedToAgentId,
    pending: input.pending,
    acceptanceCriteria: input.acceptanceCriteria,
    instructions: '',
  }
}

export function ensurePendingHandoffCanResolve(
  row: Pick<PendingHandoff, 'status' | 'version'>,
  expectedVersion: number,
): void {
  if (row.status !== 'pending') {
    throw new PendingHandoffVersionConflictError('Pending handoff is not pending')
  }
  if (row.version !== expectedVersion) {
    throw new PendingHandoffVersionConflictError('Pending handoff version mismatch')
  }
}

export function buildHandoffDispatchPlanItem(args: {
  originalRequest: AgentHandoffRequest
  editedDraft: PendingHandoff['editableDraft']
  resolvedToAgentId: string
  sourceTaskId: string
}): DispatchPlanItem {
  return {
    id: newId('task'),
    agentId: args.resolvedToAgentId,
    objective: args.originalRequest.objective,
    instructions: [
      args.editedDraft.instructions,
      `Source agent: ${args.originalRequest.fromAgentId}`,
      `Source task: ${args.sourceTaskId}`,
      `Completed:\n${args.originalRequest.completed.join('\n')}`,
      `Pending:\n${args.editedDraft.pending.join('\n')}`,
      `Relevant files:\n${args.originalRequest.relevantFiles.join('\n')}`,
      `Changed files:\n${args.originalRequest.changedFiles.join('\n')}`,
      `Artifacts:\n${args.originalRequest.artifactIds.join('\n')}`,
      `Evidence:\n${args.originalRequest.evidence.map((item) => item.label).join('\n')}`,
      `Lineage:\n${args.originalRequest.lineage.join(' -> ')}`,
    ].filter(Boolean).join('\n\n'),
    acceptanceCriteria: args.editedDraft.acceptanceCriteria,
  }
}

export function createPendingHandoffService(deps: PendingHandoffServiceDeps) {
  return {
    approveAndDispatchPendingHandoff: (args: ApprovePendingHandoffArgs) =>
      approveAndDispatchPendingHandoffWithDeps(deps, args),
    rejectPendingHandoff: (args: RejectPendingHandoffArgs) =>
      rejectPendingHandoffWithDeps(deps, args),
  }
}

export const pendingHandoffService = createPendingHandoffService({
  db,
  eventPublisher,
  scheduler,
})
```

Implementation rule: exported production helpers may be thin wrappers around `createPendingHandoffService({ db, eventPublisher, scheduler })`, but core service methods used by tests must receive `deps.db`. Do not let SQLite integration tests seed one database while service code writes to a module-global database.

- [x] **Step 4: Implement transactional pending creation**

Add:

```ts
export async function createPendingHandoffInTransaction(args: {
  tx: Transaction
  sourceDispatchTaskRowId: string
  requestedEventId: string
  conversationId: string
  parentRunId: string
  request: AgentHandoffRequest
  decision: HandoffDecision
}): Promise<PersistedHandoffResult> {
  if (decision.decision !== 'pending_approval') {
    throw new Error('Only pending approval decisions create pending handoff rows')
  }
  const now = Date.now()
  const row: PendingHandoff = {
    id: newId('phf'),
    conversationId: args.conversationId,
    parentRunId: args.parentRunId,
    sourceTaskId: args.request.sourceTaskId,
    fromAgentId: args.request.fromAgentId,
    suggestedToAgentId: args.request.suggestedToAgentId,
    resolvedToAgentId: null,
    originalRequest: args.request,
    editableDraft: buildPendingHandoffDraft({
      suggestedToAgentId: args.request.suggestedToAgentId,
      pending: args.request.pending,
      acceptanceCriteria: args.request.acceptanceCriteria,
    }),
    agentSuggestedRisk: args.request.agentSuggestedRisk,
    systemRiskLevel: decision.systemRiskLevel,
    systemRiskReasons: decision.systemRiskReasons,
    lineage: args.request.lineage,
    handoffDepth: args.request.handoffDepth,
    requestKey: args.request.requestKey,
    dispatchKey: undefined,
    requestedEventId: args.requestedEventId,
    pendingApprovalEventId: undefined,
    status: 'pending',
    version: 0,
    createdAt: now,
  }
  await args.tx.insert(schema.pendingHandoffs).values({
    id: row.id,
    conversationId: row.conversationId,
    parentRunId: row.parentRunId,
    sourceTaskId: row.sourceTaskId,
    fromAgentId: row.fromAgentId,
    suggestedToAgentId: row.suggestedToAgentId,
    resolvedToAgentId: row.resolvedToAgentId,
    originalRequest: row.originalRequest,
    editableDraft: row.editableDraft,
    agentSuggestedRisk: row.agentSuggestedRisk,
    systemRiskLevel: row.systemRiskLevel,
    systemRiskReasons: row.systemRiskReasons,
    lineage: row.lineage,
    handoffDepth: row.handoffDepth,
    requestKey: row.requestKey,
    dispatchKey: row.dispatchKey,
    requestedEventId: row.requestedEventId,
    pendingApprovalEventId: row.pendingApprovalEventId,
    status: row.status,
    version: row.version,
    createdAt: row.createdAt,
  })
  const event = await appendTaskEventInTransaction(args.tx, {
    dispatchTaskRowId: args.sourceDispatchTaskRowId,
    toState: 'waiting_approval',
    type: 'handoff_pending_approval',
    payload: { pendingHandoffId: row.id },
    actorType: 'orchestrator',
    causationId: args.requestedEventId,
    idempotencyKey: `${row.requestKey}:pending`,
  })
  await args.tx
    .update(schema.pendingHandoffs)
    .set({ pendingApprovalEventId: event.id })
    .where(eq(schema.pendingHandoffs.id, row.id))
  const persistedRow = { ...row, pendingApprovalEventId: event.id }
  return { taskEvents: [event], pendingHandoff: persistedRow, sourceFinalState: 'waiting_approval' }
}
```

AgentRunner should call this inside the same transaction that writes `handoff_requested`; the durable order is:

```text
handoff_requested -> pending_handoffs insert -> source task waiting_approval -> handoff_pending_approval
```

- [x] **Step 5: Implement shared dispatch core, auto dispatch, and user approval**

Add:

```ts
export async function dispatchHandoffInTransaction(args: {
  tx: Transaction
  conversationId: string
  parentRunId: string
  sourceDispatchTaskRowId: string
  originalRequest: AgentHandoffRequest
  resolvedToAgentId: string
  editedDraft: PendingHandoff['editableDraft']
  pendingHandoffId?: string
  approvalCauseEventId: string
  decisionSource: 'policy' | 'user'
  actorId?: string
}): Promise<PersistedHandoffResult & { dispatchTaskRowId: string; dispatchKey: string }> {
  const taskEvents: TaskEvent[] = []
  const dispatchKey = buildDispatchKey(args.originalRequest, {
    resolvedToAgentId: args.resolvedToAgentId,
    pending: args.editedDraft.pending,
    acceptanceCriteria: args.editedDraft.acceptanceCriteria,
  })
  const planItem = buildHandoffDispatchPlanItem({
    originalRequest: args.originalRequest,
    editedDraft: args.editedDraft,
    resolvedToAgentId: args.resolvedToAgentId,
    sourceTaskId: args.originalRequest.sourceTaskId,
  })
  const dispatchTaskRowId = newId('dtask')
  const now = Date.now()

  await args.tx.insert(schema.dispatchTasks).values({
    id: dispatchTaskRowId,
    conversationId: args.conversationId,
    parentRunId: args.parentRunId,
    taskId: planItem.id,
    agentId: args.resolvedToAgentId,
    planItem,
    currentState: 'queued',
    stateVersion: 0,
    lastEventSequence: 0,
    createdAt: now,
    updatedAt: now,
  })

  const approvedEvent = await appendTaskEventInTransaction(args.tx, {
    dispatchTaskRowId: args.sourceDispatchTaskRowId,
    type: 'handoff_approved',
    payload: {
      pendingHandoffId: args.pendingHandoffId,
      resolvedToAgentId: args.resolvedToAgentId,
      approvalSource: args.decisionSource,
    },
    actorType: args.decisionSource === 'user' ? 'user' : 'orchestrator',
    actorId: args.actorId,
    causationId: args.approvalCauseEventId,
    idempotencyKey: `${dispatchKey}:approved`,
  })
  taskEvents.push(approvedEvent)
  const dispatchedEvent = await appendTaskEventInTransaction(args.tx, {
    dispatchTaskRowId: args.sourceDispatchTaskRowId,
    toState: 'handed_off',
    type: 'handoff_dispatched',
    payload: { pendingHandoffId: args.pendingHandoffId, dispatchedTaskId: planItem.id },
    actorType: args.decisionSource === 'user' ? 'user' : 'orchestrator',
    actorId: args.actorId,
    causationId: approvedEvent.id,
    idempotencyKey: `${dispatchKey}:dispatched`,
  })
  taskEvents.push(dispatchedEvent)

  taskEvents.push(await appendTaskEventInTransaction(args.tx, {
    dispatchTaskRowId,
    type: 'task_created',
    payload: { task: planItem },
    actorType: 'orchestrator',
    causationId: dispatchedEvent.id,
    idempotencyKey: `${dispatchKey}:task_created`,
  }))

  return { taskEvents, dispatchedTaskId: planItem.id, dispatchTaskRowId, dispatchKey, sourceFinalState: 'handed_off' }
}

// Do not add a standalone exported autoDispatchHandoff() that opens a module-global
// db.transaction. Auto dispatch and user approval must both call dispatchHandoffInTransaction()
// from the same AgentRunner/service transaction path, then publish committed events and enqueue
// the downstream dispatch task through injected dependencies after commit.

async function approveAndDispatchPendingHandoffWithDeps(deps: PendingHandoffServiceDeps, args: {
  conversationId: string
  pendingHandoffId: string
  expectedVersion: number
  resolvedToAgentId: string
  editedDraft: PendingHandoff['editableDraft']
  resolvedBy: 'user'
}): Promise<PersistedHandoffResult> {
  const result = await deps.db.transaction(async (tx) => {
    const row = await tx.query.pendingHandoffs.findFirst({
      where: eq(schema.pendingHandoffs.id, args.pendingHandoffId),
    })
    if (!row) throw new PendingHandoffNotFoundError(`Pending handoff not found: ${args.pendingHandoffId}`)
    if (row.conversationId !== args.conversationId) throw new ConversationMismatchError('Pending handoff conversation mismatch')
    ensurePendingHandoffCanResolve(row, args.expectedVersion)
    const sourceTask = await tx.query.dispatchTasks.findFirst({
      where: and(
        eq(schema.dispatchTasks.parentRunId, row.parentRunId),
        eq(schema.dispatchTasks.taskId, row.sourceTaskId),
      ),
    })
    if (!sourceTask) throw new Error(`Source dispatch task not found: ${row.sourceTaskId}`)

    const originalRequest = row.originalRequest
    const request: AgentHandoffRequest = {
      ...originalRequest,
      suggestedToAgentId: args.resolvedToAgentId,
      pending: args.editedDraft.pending,
      acceptanceCriteria: args.editedDraft.acceptanceCriteria,
    }
    const riskOptions = await buildPersistedHandoffRiskContext(tx, {
      pendingHandoff: row,
      editedDraft: args.editedDraft,
      resolvedToAgentId: args.resolvedToAgentId,
    })
    const decision = classifyHandoffRisk(request, riskOptions)
    const now = Date.now()
    const dispatched = await dispatchHandoffInTransaction({
      tx,
      conversationId: row.conversationId,
      parentRunId: row.parentRunId,
      sourceDispatchTaskRowId: sourceTask.id,
      approvalCauseEventId: row.pendingApprovalEventId ?? row.requestedEventId,
      originalRequest: request,
      resolvedToAgentId: args.resolvedToAgentId,
      editedDraft: args.editedDraft,
      pendingHandoffId: row.id,
      decisionSource: 'user',
      actorId: args.resolvedBy,
    })

    const updateResult = await tx
      .update(schema.pendingHandoffs)
      .set({
        status: 'dispatched',
        version: row.version + 1,
        resolvedBy: args.resolvedBy,
        resolvedToAgentId: args.resolvedToAgentId,
        editableDraft: args.editedDraft,
        systemRiskLevel: decision.systemRiskLevel,
        systemRiskReasons: decision.systemRiskReasons,
        dispatchKey: dispatched.dispatchKey,
        dispatchedTaskId: dispatched.dispatchedTaskId,
        dispatchAttemptedAt: now,
        resolvedAt: now,
      })
      .where(and(eq(schema.pendingHandoffs.id, row.id), eq(schema.pendingHandoffs.version, row.version)))
    if (updateResult.changes !== 1) throw new PendingHandoffVersionConflictError('Pending handoff CAS update failed')

    return dispatched
  })
  deps.eventPublisher.publishPersistedHandoffResult(result)
  if (result.dispatchTaskRowId) deps.scheduler.enqueueQueuedDispatchTask(result.dispatchTaskRowId)
  return result
}

export async function buildPersistedHandoffRiskContext(
  tx: Transaction,
  args: {
    pendingHandoff: PendingHandoff
    editedDraft: PendingHandoff['editableDraft']
    resolvedToAgentId: string
  },
): Promise<RiskClassifierOptions> {
  return {
    autoDispatchEnabled: false,
    allowedAutoDispatchKinds: [],
    hasFileConflict: await persistedFileConflict(tx, args),
    missingCapabilities: await persistedMissingCapabilities(tx, args),
    hasCrossWorkspaceTarget: await persistedCrossWorkspaceTarget(tx, args),
    hasCrossConversationTarget: await persistedCrossConversationTarget(tx, args),
    hasFailedEvidence: args.pendingHandoff.originalRequest.evidence.some((item) => item.passed === false),
    hasUpstreamBlockers: await sourceTaskHasUnresolvedBlockers(tx, args.pendingHandoff.sourceTaskId),
    hasMissingTargetPaths:
      args.pendingHandoff.originalRequest.relevantFiles.length === 0 &&
      args.pendingHandoff.originalRequest.changedFiles.length === 0,
    duplicateRequest: await persistedDispatchKeyExists(tx, args),
  }
}
```

Keep the pending row update, downstream task insert, source-task `handoff_approved`, source-task `handoff_dispatched`, and downstream `task_created` event inserts inside one transaction.

- [x] **Step 6: Implement transactional rejection**

Add this to `src/server/pending-handoff-service.ts`:

```ts
async function rejectPendingHandoffWithDeps(deps: PendingHandoffServiceDeps, args: {
  conversationId: string
  pendingHandoffId: string
  expectedVersion: number
  resolvedBy: 'user'
  rejectionResolution: 'resume_source' | 'request_input' | 'cancel_source'
  reason?: string
}): Promise<PersistedHandoffResult> {
  const result = await deps.db.transaction(async (tx) => {
    const row = await tx.query.pendingHandoffs.findFirst({
      where: eq(schema.pendingHandoffs.id, args.pendingHandoffId),
    })
    if (!row) throw new PendingHandoffNotFoundError(`Pending handoff not found: ${args.pendingHandoffId}`)
    if (row.conversationId !== args.conversationId) throw new ConversationMismatchError('Pending handoff conversation mismatch')
    ensurePendingHandoffCanResolve(row, args.expectedVersion)
    const sourceTask = await tx.query.dispatchTasks.findFirst({
      where: and(
        eq(schema.dispatchTasks.parentRunId, row.parentRunId),
        eq(schema.dispatchTasks.taskId, row.sourceTaskId),
      ),
    })
    if (!sourceTask) throw new Error(`Source dispatch task not found: ${row.sourceTaskId}`)

    const now = Date.now()
    const updateResult = await tx
      .update(schema.pendingHandoffs)
      .set({
        status: 'rejected',
        version: row.version + 1,
        resolvedBy: args.resolvedBy,
        resolvedAt: now,
      })
      .where(and(eq(schema.pendingHandoffs.id, row.id), eq(schema.pendingHandoffs.version, row.version)))
    if (updateResult.changes !== 1) throw new PendingHandoffVersionConflictError('Pending handoff CAS update failed')

    const nextState =
      args.rejectionResolution === 'resume_source'
        ? 'assigned'
        : args.rejectionResolution === 'request_input'
          ? 'waiting_input'
          : 'cancelled'
    const event = await appendTaskEventInTransaction(tx, {
      dispatchTaskRowId: sourceTask.id,
      toState: nextState,
      type: 'handoff_rejected',
      payload: { pendingHandoffId: row.id, reason: args.reason },
      actorType: 'user',
      actorId: args.resolvedBy,
      causationId: row.pendingApprovalEventId ?? row.requestedEventId,
      idempotencyKey: `${row.requestKey}:rejected`,
    })
    return { taskEvents: [event], sourceFinalState: nextState }
  })
  deps.eventPublisher.publishPersistedHandoffResult(result)
  return result
}
```

- [x] **Step 7: Run service tests**

Run:

```powershell
pnpm exec vitest run src/server/pending-handoff-service.test.ts
pnpm typecheck
```

Expected: tests PASS and typecheck PASS.

- [x] **Step 8: Commit handoff service**

Run:

```powershell
git add src/server/pending-handoff-service.ts src/server/pending-handoff-service.test.ts
git commit -m "feat(orchestrator): add pending handoff service"
```

Expected: one service commit.

---

## Task 8: AgentRunner Integration

**Files:**
- Modify: `src/server/agent-runner.ts`
- Modify: `src/server/task-result-report.ts`
- Test: `src/server/agent-runner-handoff.test.ts`

- [x] **Step 1: Add focused tests for blocker resolution and handoff materialization**

Create `src/server/agent-runner-handoff.test.ts` with pure helper expectations:

```ts
import { describe, expect, it } from 'vitest'

import { materializeHandoffRequest, resolveBlockedReport } from './agent-runner'

describe('AgentRunner native handoff helpers', () => {
  it('maps user input blockers to waiting_input', () => {
    expect(resolveBlockedReport('user_input')).toEqual({ action: 'transition', state: 'waiting_input' })
  })

  it('maps approval blockers to waiting_approval', () => {
    expect(resolveBlockedReport('approval')).toEqual({ action: 'transition', state: 'waiting_approval' })
  })

  it('asks orchestrator to replan missing capability blockers', () => {
    expect(resolveBlockedReport('missing_capability')).toEqual({ action: 'replan' })
  })

  it('maps unrecoverable blockers to failed', () => {
    expect(resolveBlockedReport('unrecoverable')).toEqual({ action: 'fail', reason: 'Task reported unrecoverable blocker' })
  })

  it('materializes model handoff input with scheduler-owned fields', () => {
    const { request, targetResolution, registryUnknowns } = materializeHandoffRequest(
      {
        suggestedToAgentMention: '@Reviewer',
        objective: 'Review implementation',
        summary: 'Ready for review',
        reason: 'Implementation boundary complete',
        completed: ['Implemented'],
        pending: ['Review'],
        acceptanceCriteria: ['No blockers'],
        relevantFiles: ['src/button.tsx'],
        changedFiles: ['src/button.tsx'],
        artifactIds: [],
        evidence: [],
        requiredCapabilities: ['code_review'],
        requestedTools: ['fs_read'],
        requestedPermissions: ['workspace_read'],
        requestedActions: [],
      },
      childTaskContextFixture(),
    )
    expect(targetResolution).toEqual({ status: 'resolved', agentId: 'ag_reviewer' })
    expect(registryUnknowns).toEqual({ capabilities: [], tools: [], permissions: [], actions: [] })
    expect(request.id).toMatch(/^hr_/)
    expect(request.sourceTaskId).toBe('task_1')
    expect(request.requestKey).toMatch(/^handoff:/)
    expect(request.handoffDepth).toBe(1)
  })
})
```

- [x] **Step 2: Add helper exports**

Modify `src/server/agent-runner.ts`:

```ts
import {
  isTaskStatusReportToolName,
  readTaskStatusReportFromToolResult,
  REPORT_TASK_STATUS_TOOL_NAME,
} from './task-status-report'
import {
  normalizeActionIds,
  normalizeCapabilityIds,
  normalizePermissionIds,
  normalizeRequestedToolIds,
} from './capability-registry'
import { buildRequestKey } from './handoff-risk'
import type { AgentHandoffRequest, AgentHandoffToolInput, BlockerType, DispatchTaskState } from '@/shared/types'
```

Add exported helper near other pure helpers:

```ts
export type BlockerResolution =
  | { action: 'transition'; state: DispatchTaskState }
  | { action: 'replan' }
  | { action: 'redispatch' }
  | { action: 'fail'; reason: string }

export type AgentTargetResolution =
  | { status: 'resolved'; agentId: string }
  | { status: 'missing' }
  | { status: 'unknown'; mention: string }
  | { status: 'ambiguous'; candidateIds: string[] }
  | { status: 'orchestrator' }

export type HandoffTargetOutcome =
  | { action: 'continue'; forcePending?: boolean; forceHighRisk?: boolean }
  | { action: 'reject'; reason: string }
  | { action: 'replan'; reason: string }

export function resolveHandoffTargetOutcome(
  resolution: AgentTargetResolution,
  context: ChildTaskContext,
): HandoffTargetOutcome {
  switch (resolution.status) {
    case 'resolved':
      return { action: 'continue' }
    case 'missing':
      return { action: 'continue', forcePending: true }
    case 'ambiguous':
      return { action: 'continue', forcePending: true, forceHighRisk: true }
    case 'unknown':
      return { action: 'reject', reason: `Unknown target Agent: ${resolution.mention}` }
    case 'orchestrator':
      return { action: 'replan', reason: 'Handoff target is Orchestrator' }
  }
}

export interface MaterializedHandoff {
  request: AgentHandoffRequest
  targetResolution: AgentTargetResolution
  registryUnknowns: {
    capabilities: string[]
    tools: string[]
    permissions: string[]
    actions: string[]
  }
}

export function resolveBlockedReport(blockerType: BlockerType): BlockerResolution {
  switch (blockerType) {
    case 'dependency':
    case 'external_condition':
      return { action: 'transition', state: 'waiting_dependency' }
    case 'user_input':
      return { action: 'transition', state: 'waiting_input' }
    case 'approval':
      return { action: 'transition', state: 'waiting_approval' }
    case 'missing_capability':
      return { action: 'replan' }
    case 'missing_tool':
      return { action: 'redispatch' }
    case 'unrecoverable':
      return { action: 'fail', reason: 'Task reported unrecoverable blocker' }
  }
}

export function materializeHandoffRequest(
  input: AgentHandoffToolInput,
  context: ChildTaskContext,
): MaterializedHandoff {
  const capabilities = normalizeCapabilityIds(input.requiredCapabilities)
  const tools = normalizeRequestedToolIds(input.requestedTools)
  const permissions = normalizePermissionIds(input.requestedPermissions)
  const actions = normalizeActionIds(input.requestedActions)
  const targetResolution = resolveAgentTarget(input.suggestedToAgentId, input.suggestedToAgentMention, context.agents)
  const request: AgentHandoffRequest = {
    ...input,
    suggestedToAgentId: targetResolution.status === 'resolved' ? targetResolution.agentId : null,
    id: newId('hr'),
    sourceTaskId: context.taskId,
    parentRunId: context.parentRunId,
    fromAgentId: context.agentId,
    requiredCapabilities: capabilities.known,
    requestedTools: tools.known,
    requestedPermissions: permissions.known,
    requestedActions: actions.known,
    lineage: [...context.lineage, context.taskId],
    handoffDepth: context.handoffDepth + 1,
    requestKey: '',
  }
  return {
    request: { ...request, requestKey: buildRequestKey(request) },
    targetResolution,
    registryUnknowns: {
      capabilities: capabilities.unknown,
      tools: tools.unknown,
      permissions: permissions.unknown,
      actions: actions.unknown,
    },
  }
}

export async function buildHandoffRiskContext(
  request: AgentHandoffRequest,
  childContext: ChildTaskContext,
  registryUnknowns: MaterializedHandoff['registryUnknowns'],
): Promise<RiskClassifierOptions> {
  const unknownRegistryValues = Object.values(registryUnknowns).flat()
  return {
    autoDispatchEnabled: childContext.autoDispatchEnabled,
    allowedAutoDispatchKinds: childContext.allowedAutoDispatchKinds,
    hasFileConflict: await hasRunningTaskFileConflict(request, childContext),
    hasCrossWorkspaceTarget: requestCrossesWorkspace(request, childContext),
    hasCrossConversationTarget: requestCrossesConversation(request, childContext),
    hasFailedEvidence: request.evidence.some((item) => item.passed === false),
    hasUpstreamBlockers: childContext.currentBlockers.length > 0,
    hasMissingTargetPaths: request.relevantFiles.length === 0 && request.changedFiles.length === 0,
    hasMajorPhaseBoundary: crossesMajorPhaseBoundary(request, childContext),
    modifiesExistingFiles: await touchesExistingFiles(request, childContext.workspaceId),
    missingCapabilities: await missingTargetCapabilities(request, childContext),
    unknownRegistryValues,
    duplicateRequest: await requestKeyExists(request.requestKey),
    maxHandoffDepth: childContext.maxHandoffDepth,
  }
}
```

- [x] **Step 3: Ensure child task tool set includes status tool**

In `runAgent`, change:

```ts
const toolNames = args.requireTaskReport
  ? ensureIncludes(baseToolNames, REPORT_TASK_RESULT_TOOL_NAME)
  : baseToolNames
```

to:

```ts
const toolNames = args.requireTaskReport
  ? ensureIncludes(ensureIncludes(baseToolNames, REPORT_TASK_STATUS_TOOL_NAME), REPORT_TASK_RESULT_TOOL_NAME)
  : baseToolNames
```

- [x] **Step 4: Process task status reports immediately from tool results**

In the event consumption path where `readTaskResultReportFromToolResult` is used, also call the status handler immediately. Do not accumulate status reports for post-attempt batch processing:

```ts
if (isTaskStatusReportToolName(event.toolName)) {
  const toolReport = readTaskStatusReportFromToolResult(event.result)
  if (toolReport) {
    await processTaskStatusToolReport({
      dispatchTaskRowId,
      childTaskContext,
      toolReport,
      emitStreamEvent,
    })
  }
}
```

`processTaskStatusToolReport()` must validate, persist a task event, update scheduler state when needed, publish SSE immediately, and request the child run to stop or pause when the report is `blocked` or `handoff_requested`.

- [x] **Step 5: Emit result_submitted before verification**

In `runChildTaskAttempt`, after raw child run returns and before `runRequiredCommands`, insert task event creation:

```ts
async function appendAndPublishTaskEvent<K extends keyof TaskEventPayloadMap>(
  args: AppendTaskEventArgs<K>,
): Promise<TaskEvent> {
  const event = await appendTaskEvent(args)
  eventPublisher.publish({
    type: 'task.event',
    conversationId: event.conversationId,
    event,
    timestamp: Date.now(),
  })
  return event
}

const resultReport = raw.taskResultReport
if (resultReport) {
  await appendAndPublishTaskEvent({
    dispatchTaskRowId,
    toState: 'verifying',
    type: 'result_submitted',
    payload: resultReport,
    actorType: 'agent',
    actorId: task.agentId,
  })
}
```

If the current code does not have `dispatchTaskRowId`, first create dispatch task rows when the plan is accepted and carry the row id in `DagContext`.

Immediately after `result_submitted`, write the verification lifecycle around the existing evidence gates:

```ts
await appendAndPublishTaskEvent({
  dispatchTaskRowId,
  type: 'verification_started',
  payload: { requiredCommands: requiredCommands.length },
  actorType: 'system',
})

const verification = await runRequiredCommandsAndEvidenceGates(...)
if (verification.ok) {
  await appendAndPublishTaskEvent({
    dispatchTaskRowId,
    toState: 'completed',
    type: 'task_completed',
    payload: { summary: resultReport.summary, evidenceCount: verification.evidenceCount },
    actorType: 'system',
  })
} else if (verification.recoverable) {
  await appendAndPublishTaskEvent({
    dispatchTaskRowId,
    toState: verification.nextState,
    type: 'task_blocked',
    payload: verification.remediationReport,
    actorType: 'system',
  })
} else {
  await appendAndPublishTaskEvent({
    dispatchTaskRowId,
    toState: 'failed',
    type: 'task_failed',
    payload: { reason: verification.reason },
    actorType: 'system',
  })
}
```

- [x] **Step 6: Emit assigned and started events**

When a dispatch task is queued from the approved plan, insert `dispatch_tasks` row with `currentState='queued'` and a `task_created` event. After transaction commit, publish `dispatch.task_queued` and enqueue the row id into the scheduler queue.

Add a scheduler claim helper:

```ts
export async function claimQueuedDispatchTask(
  dispatchTaskRowId: string,
): Promise<{ task: DispatchTaskRow; event: TaskEvent } | null> {
  return db.transaction(async (tx) => {
    const task = await tx.query.dispatchTasks.findFirst({
      where: eq(schema.dispatchTasks.id, dispatchTaskRowId),
    })
    if (!task || task.currentState !== 'queued') return null
    const event = await appendTaskEventInTransaction(tx, {
      dispatchTaskRowId,
      toState: 'assigned',
      type: 'task_assigned',
      payload: { assignedAgentId: task.agentId! },
      actorType: 'system',
    })
    const assignedTask = await tx.query.dispatchTasks.findFirst({
      where: eq(schema.dispatchTasks.id, dispatchTaskRowId),
    })
    if (!assignedTask) throw new Error(`Dispatch task disappeared after claim: ${dispatchTaskRowId}`)
    return { task: assignedTask, event }
  })
}
```

On app startup and Orchestrator recovery, scan `dispatch_tasks` where `current_state='queued'` and enqueue them. Publish the returned `task_assigned` event after the claim transaction commits. When `dispatch.start` is about to publish, transition from assigned to running with:

```ts
await appendAndPublishTaskEvent({
  dispatchTaskRowId,
  toState: 'running',
  type: 'task_started',
  payload: { childRunId },
  actorType: 'system',
})
```

`handed_off` source tasks must count as source-agent terminal, but Parent Run completion must wait for all dynamically created downstream tasks. Add downstream handoff tasks to the current run task set before final aggregation.

- [x] **Step 7: Implement immediate blocked and handoff status handling**

Add `processTaskStatusToolReport()` and call it as soon as the tool result arrives:

```ts
async function processTaskStatusToolReport(args: {
  dispatchTaskRowId: string
  childTaskContext: ChildTaskContext
  toolReport: AgentTaskStatusToolReport
  emitStreamEvent: (event: StreamEvent) => void
}): Promise<void> {
  if (args.toolReport.type === 'progress') {
    const event = await appendTaskEvent({
      dispatchTaskRowId: args.dispatchTaskRowId,
      type: 'progress_reported',
      payload: args.toolReport,
      actorType: 'agent',
      actorId: args.childTaskContext.agentId,
    })
    args.emitStreamEvent({ type: 'task.event', conversationId: event.conversationId, event, timestamp: Date.now() })
    return
  }

  if (args.toolReport.type === 'blocked') {
    if (!args.toolReport.blockerType) throw new Error('blocked report requires blockerType')
    const resolution = resolveBlockedReport(args.toolReport.blockerType)
    const blockedEvent = await appendTaskEvent({
      dispatchTaskRowId: args.dispatchTaskRowId,
      toState: resolution.action === 'transition' ? resolution.state : undefined,
      type: 'task_blocked',
      payload: args.toolReport,
      actorType: 'agent',
      actorId: args.childTaskContext.agentId,
    })
    args.emitStreamEvent({ type: 'task.event', conversationId: blockedEvent.conversationId, event: blockedEvent, timestamp: Date.now() })
    if (resolution.action === 'fail') {
      const failedEvent = await appendTaskEvent({
        dispatchTaskRowId: args.dispatchTaskRowId,
        toState: 'failed',
        type: 'task_failed',
        payload: { reason: resolution.reason },
        actorType: 'orchestrator',
        causationId: blockedEvent.id,
      })
      args.emitStreamEvent({ type: 'task.event', conversationId: failedEvent.conversationId, event: failedEvent, timestamp: Date.now() })
    } else if (resolution.action !== 'transition') {
      await requestOrchestratorRemediation(args.childTaskContext, resolution)
    }
    await requestChildRunStop(args.childTaskContext.childRunId, 'blocked')
    return
  }

  if (args.toolReport.type === 'handoff_requested' && args.toolReport.handoff) {
    const materialized = materializeHandoffRequest(args.toolReport.handoff, args.childTaskContext)
    const request = materialized.request
    const targetOutcome = resolveHandoffTargetOutcome(materialized.targetResolution, args.childTaskContext)
    let decision: HandoffDecision | null = null
    if (targetOutcome.action === 'continue') {
      const riskOptions = await buildHandoffRiskContext(request, args.childTaskContext, materialized.registryUnknowns)
      applyTargetOutcomeToRiskOptions(riskOptions, targetOutcome)
      decision = classifyHandoffRisk(request, riskOptions)
    }
    const result = await db.transaction(async (tx): Promise<PersistedHandoffResult> => {
      const taskEvents: TaskEvent[] = []
      taskEvents.push(await appendTaskEventInTransaction(tx, {
        dispatchTaskRowId: args.dispatchTaskRowId,
        type: 'handoff_requested',
        payload: request,
        actorType: 'agent',
        actorId: args.childTaskContext.agentId,
        idempotencyKey: `${request.requestKey}:requested`,
      }))
      const requestedEventId = taskEvents[0].id
      if (targetOutcome.action === 'replan') {
        return { taskEvents, sourceFinalState: 'running' }
      }
      if (targetOutcome.action === 'reject') {
        const rejected = await appendTaskEventInTransaction(tx, {
          dispatchTaskRowId: args.dispatchTaskRowId,
          toState: 'waiting_input',
          type: 'handoff_rejected',
          payload: { reason: targetOutcome.reason },
          actorType: 'orchestrator',
          causationId: requestedEventId,
          idempotencyKey: `${request.requestKey}:target_rejected`,
        })
        return { taskEvents: [...taskEvents, rejected], sourceFinalState: 'waiting_input' }
      }
      if (!decision) throw new Error('Handoff decision missing after target resolution')
      if (decision.decision === 'auto_approved') {
        const dispatched = await dispatchHandoffInTransaction({
          tx,
          conversationId: args.childTaskContext.conversationId,
          parentRunId: args.childTaskContext.parentRunId,
          sourceDispatchTaskRowId: args.dispatchTaskRowId,
          approvalCauseEventId: requestedEventId,
          originalRequest: request,
          resolvedToAgentId: decision.resolvedToAgentId!,
          editedDraft: buildPendingHandoffDraft({
            suggestedToAgentId: decision.resolvedToAgentId,
            pending: request.pending,
            acceptanceCriteria: request.acceptanceCriteria,
          }),
          decisionSource: 'policy',
        })
        return { ...dispatched, taskEvents: [...taskEvents, ...dispatched.taskEvents] }
      } else {
        const pending = await createPendingHandoffInTransaction({
          tx,
          sourceDispatchTaskRowId: args.dispatchTaskRowId,
          requestedEventId,
          conversationId: args.childTaskContext.conversationId,
          parentRunId: args.childTaskContext.parentRunId,
          request,
          decision,
        })
        return { ...pending, taskEvents: [...taskEvents, ...pending.taskEvents] }
      }
    })
    emitPersistedHandoffResult(result, args.emitStreamEvent, args.childTaskContext.scheduler)
    if (targetOutcome.action === 'replan') {
      await requestOrchestratorRemediation(args.childTaskContext, targetOutcome)
    }
    await requestChildRunStop(args.childTaskContext.childRunId, 'handoff_requested')
  }
}

function emitPersistedHandoffResult(
  result: PersistedHandoffResult,
  emitStreamEvent: (event: StreamEvent) => void,
  scheduler: SchedulerQueue,
): void {
  const timestamp = Date.now()
  const conversationId = result.pendingHandoff?.conversationId ?? result.taskEvents[0]?.conversationId
  if (!conversationId) throw new Error('Persisted handoff result has no conversation id')
  for (const event of result.taskEvents) {
    emitStreamEvent({ type: 'task.event', conversationId: event.conversationId, event, timestamp })
  }
  if (result.pendingHandoff) {
    emitStreamEvent({
      type: 'handoff.pending',
      conversationId: result.pendingHandoff.conversationId,
      pendingHandoff: result.pendingHandoff,
      timestamp,
    })
  }
  if (result.dispatchedTaskId) {
    emitStreamEvent({
      type: 'handoff.resolved',
      conversationId,
      pendingId: result.pendingHandoff?.id,
      dispatchedTaskId: result.dispatchedTaskId,
      status: 'dispatched',
      timestamp,
    })
  }
  if (result.dispatchTaskRowId) {
    scheduler.enqueueQueuedDispatchTask(result.dispatchTaskRowId)
    emitStreamEvent({
      type: 'dispatch.task_queued',
      conversationId,
      dispatchTaskRowId: result.dispatchTaskRowId,
      taskId: result.dispatchedTaskId!,
      timestamp,
    })
  }
}
```

`collectUnknownRegistryValues()` must reuse the registry helpers so unknown capabilities, tools, and permissions flow into the risk classifier as `unknown_registry_value` reasons. `handoff_requested`, pending creation, waiting state, and auto dispatch must occur in the same transaction.

Remove post-attempt status-report accumulation entirely. Status reports are stream-time control messages, not child-run completion artifacts.

- [x] **Step 8: Update tool guidance**

In `buildToolGuidance`, add:

```ts
if (tools.has(REPORT_TASK_STATUS_TOOL_NAME)) {
  add([
    '### report_task_status',
    '用途：报告被分派子任务的非最终状态。progress 用于可见进展，blocked 用于阻塞，handoff_requested 用于明确 @ 接手 Agent 的交接请求。',
    '不要用 report_task_status 上报最终完成；最终提交必须调用 report_task_result。',
    'handoff_requested 必须包含 handoff 包，且目标 Agent 只是建议目标，Orchestrator 保留最终派发权。',
  ])
}
```

- [x] **Step 9: Run AgentRunner checks**

Run:

```powershell
pnpm exec vitest run src/server/agent-runner-handoff.test.ts src/server/task-status-report.test.ts
pnpm typecheck
pnpm test
```

Expected: focused tests PASS, typecheck PASS, full test suite PASS.

- [x] **Step 10: Commit AgentRunner integration**

Run:

```powershell
git add src/server/agent-runner.ts src/server/task-result-report.ts src/server/agent-runner-handoff.test.ts
git commit -m "feat(orchestrator): integrate task status events"
```

Expected: one integration commit.

---

## Task 9: Pending Handoff APIs And Compact UI

**Files:**
- Create: `src/app/api/conversations/[id]/pending-handoffs/route.ts`
- Create: `src/app/api/conversations/[id]/pending-handoffs/[handoffId]/route.ts`
- Create: `src/app/api/conversations/[id]/task-events/route.ts`
- Create: `src/components/pending-handoff-card.tsx`
- Modify: `src/components/chat-panel.tsx`
- Modify: `src/stores/app-store.ts`
- Test: `src/stores/app-store.test.ts`

- [x] **Step 1: Add store event tests**

Append to `src/stores/app-store.test.ts`:

```ts
it('stores pending handoff events', () => {
  const pending = {
    id: 'phf_1',
    conversationId: 'conv_1',
    parentRunId: 'run_1',
    sourceTaskId: 't1',
    fromAgentId: 'ag_frontend',
    suggestedToAgentId: 'ag_reviewer',
    resolvedToAgentId: null,
    originalRequest: {
      id: 'hr_1',
      sourceTaskId: 't1',
      parentRunId: 'run_1',
      fromAgentId: 'ag_frontend',
      suggestedToAgentId: 'ag_reviewer',
      objective: 'Review',
      summary: 'Ready',
      reason: 'Implementation done',
      completed: ['Implemented'],
      pending: ['Review'],
      acceptanceCriteria: ['No blockers'],
      relevantFiles: [],
      changedFiles: [],
      artifactIds: [],
      evidence: [],
      requiredCapabilities: ['code_review'],
      requestedTools: ['fs_read'],
      requestedPermissions: ['workspace_read'],
      requestedActions: [],
      lineage: ['t1'],
      handoffDepth: 1,
      requestKey: 'handoff:abc',
    },
    editableDraft: {
      resolvedToAgentId: 'ag_reviewer',
      pending: ['Review'],
      acceptanceCriteria: ['No blockers'],
      instructions: '',
    },
    systemRiskLevel: 'medium',
    systemRiskReasons: [],
    lineage: ['t1'],
    handoffDepth: 1,
    requestKey: 'handoff:abc',
    status: 'pending',
    version: 0,
    createdAt: 1,
  } as const

  useAppStore.getState().applyEvent({
    type: 'handoff.pending',
    conversationId: 'conv_1',
    timestamp: 1,
    pendingHandoff: pending,
  })

  expect(useAppStore.getState().pendingHandoffs[pending.id]).toEqual(pending)
})
```

- [x] **Step 2: Extend store state**

Modify `src/stores/app-store.ts` state shape:

```ts
pendingHandoffs: Record<string, PendingHandoff>
pendingHandoffIdsByConv: Record<string, string[]>
taskEvents: Record<string, TaskEvent>
taskEventIdsByConversation: Record<string, string[]>
```

Initialize them in the default state. Add reducer cases:

```ts
case 'task.event': {
  state.taskEvents[event.event.id] = event.event
  const ids = state.taskEventIdsByConversation[event.event.conversationId] ?? []
  if (!ids.includes(event.event.id)) ids.push(event.event.id)
  ids.sort((a, b) => state.taskEvents[a].eventOrdinal - state.taskEvents[b].eventOrdinal)
  state.taskEventIdsByConversation[event.event.conversationId] = ids
  break
}
case 'handoff.pending': {
  state.pendingHandoffs[event.pendingHandoff.id] = event.pendingHandoff
  const ids = state.pendingHandoffIdsByConv[event.conversationId] ?? []
  if (!ids.includes(event.pendingHandoff.id)) ids.push(event.pendingHandoff.id)
  state.pendingHandoffIdsByConv[event.conversationId] = ids
  break
}
case 'handoff.resolved': {
  if (event.pendingId) {
    const pending = state.pendingHandoffs[event.pendingId]
    if (pending) pending.status = event.status
  }
  break
}
```

- [x] **Step 3: Implement list API**

Create `src/app/api/conversations/[id]/pending-handoffs/route.ts`:

```ts
import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const rows = await db.query.pendingHandoffs.findMany({
    where: and(eq(schema.pendingHandoffs.conversationId, id), eq(schema.pendingHandoffs.status, 'pending')),
  })
  return NextResponse.json({ pendingHandoffs: rows })
}
```

- [x] **Step 4: Implement resolve API**

Create `src/app/api/conversations/[id]/pending-handoffs/[handoffId]/route.ts`:

```ts
import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  ConversationMismatchError,
  pendingHandoffService,
  PendingHandoffNotFoundError,
  PendingHandoffVersionConflictError,
} from '@/server/pending-handoff-service'

const BodySchema = z.object({
  action: z.enum(['approve', 'reject']),
  version: z.number().int().nonnegative(),
  resolvedToAgentId: z.string().min(1).optional(),
  pending: z.array(z.string().min(1)).optional(),
  acceptanceCriteria: z.array(z.string().min(1)).optional(),
  instructions: z.string().optional(),
  rejectionResolution: z.enum(['resume_source', 'request_input', 'cancel_source']).optional(),
  reason: z.string().optional(),
})

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; handoffId: string }> },
) {
  const { id, handoffId } = await params
  const body = BodySchema.safeParse(await req.json())
  if (!body.success) {
    return NextResponse.json({ error: body.error.message }, { status: 400 })
  }
  try {
    if (body.data.action === 'approve') {
      if (!body.data.resolvedToAgentId || !body.data.pending || !body.data.acceptanceCriteria) {
        return NextResponse.json({ error: 'resolvedToAgentId, pending, and acceptanceCriteria are required for approve' }, { status: 400 })
      }
      const result = await pendingHandoffService.approveAndDispatchPendingHandoff({
        conversationId: id,
        pendingHandoffId: handoffId,
        expectedVersion: body.data.version,
        resolvedToAgentId: body.data.resolvedToAgentId,
        editedDraft: {
          resolvedToAgentId: body.data.resolvedToAgentId,
          pending: body.data.pending,
          acceptanceCriteria: body.data.acceptanceCriteria,
          instructions: body.data.instructions ?? '',
        },
        resolvedBy: 'user',
      })
      return NextResponse.json({ ok: true, result })
    }
    const result = await pendingHandoffService.rejectPendingHandoff({
      conversationId: id,
      pendingHandoffId: handoffId,
      expectedVersion: body.data.version,
      resolvedBy: 'user',
      rejectionResolution: body.data.rejectionResolution ?? 'resume_source',
      reason: body.data.reason,
    })
    return NextResponse.json({ ok: true, result })
  } catch (error) {
    if (error instanceof PendingHandoffVersionConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 })
    }
    if (error instanceof PendingHandoffNotFoundError || error instanceof ConversationMismatchError) {
      return NextResponse.json({ error: 'Pending handoff not found' }, { status: 404 })
    }
    throw error
  }
}
```

- [x] **Step 5: Implement task event reload API**

Create `src/app/api/conversations/[id]/task-events/route.ts`:

```ts
import { NextResponse } from 'next/server'
import { asc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const rows = await db.query.taskEvents.findMany({
    where: eq(schema.taskEvents.conversationId, id),
    orderBy: [asc(schema.taskEvents.eventOrdinal)],
  })
  return NextResponse.json({ taskEvents: rows })
}
```

The current conversation initial-load path should call this endpoint or merge the same rows into the existing conversation payload before subscribing to SSE.

- [x] **Step 6: Create compact card and task event components**

Create `src/components/pending-handoff-card.tsx`:

```tsx
'use client'

import { useState } from 'react'

import type { PendingHandoff } from '@/shared/types'

export function PendingHandoffCard({
  conversationId,
  handoff,
  agents,
  onResolved,
}: {
  conversationId: string
  handoff: PendingHandoff
  agents: Array<{ id: string; name: string }>
  onResolved: (pendingId: string, status: 'approved' | 'rejected' | 'dispatched') => void
}) {
  const [resolvedToAgentId, setResolvedToAgentId] = useState(
    handoff.editableDraft.resolvedToAgentId ?? handoff.suggestedToAgentId ?? '',
  )
  const [pending, setPending] = useState(handoff.editableDraft.pending.join('\n'))
  const [criteria, setCriteria] = useState(handoff.editableDraft.acceptanceCriteria.join('\n'))
  const [instructions, setInstructions] = useState(handoff.editableDraft.instructions)
  const [isSubmitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function resolve(action: 'approve' | 'reject') {
    setSubmitting(true)
    setError(null)
    const res = await fetch(`/api/conversations/${conversationId}/pending-handoffs/${handoff.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action,
        version: handoff.version,
        resolvedToAgentId,
        pending: pending.split('\n').map((line) => line.trim()).filter(Boolean),
        acceptanceCriteria: criteria.split('\n').map((line) => line.trim()).filter(Boolean),
        instructions,
      }),
    })
    setSubmitting(false)
    if (res.status === 409) {
      setError('This handoff was updated elsewhere. Refresh before trying again.')
      return
    }
    if (!res.ok) setError(await res.text())
    else onResolved(handoff.id, action === 'approve' ? 'dispatched' : 'rejected')
  }

  return (
    <section className="rounded-md border bg-background p-3 text-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="font-medium">Pending handoff</div>
        <div className="text-xs text-muted-foreground">{handoff.systemRiskLevel}</div>
      </div>
      <div className="space-y-2">
        <div>
          <div className="text-xs text-muted-foreground">Completed</div>
          <ul className="list-disc pl-5">
            {handoff.originalRequest.completed.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <label className="block">
          <span className="text-xs text-muted-foreground">Receiving agent</span>
          <select className="mt-1 w-full rounded-md border p-2" value={resolvedToAgentId} onChange={(event) => setResolvedToAgentId(event.target.value)}>
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>{agent.name}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-xs text-muted-foreground">Pending work</span>
          <textarea className="mt-1 min-h-20 w-full rounded-md border p-2" value={pending} onChange={(event) => setPending(event.target.value)} />
        </label>
        <label className="block">
          <span className="text-xs text-muted-foreground">Acceptance criteria</span>
          <textarea className="mt-1 min-h-20 w-full rounded-md border p-2" value={criteria} onChange={(event) => setCriteria(event.target.value)} />
        </label>
        <label className="block">
          <span className="text-xs text-muted-foreground">Additional instructions</span>
          <textarea className="mt-1 min-h-16 w-full rounded-md border p-2" value={instructions} onChange={(event) => setInstructions(event.target.value)} />
        </label>
        {error ? <div className="text-xs text-destructive">{error}</div> : null}
        <div className="flex justify-end gap-2">
          <button type="button" disabled={isSubmitting} onClick={() => resolve('reject')}>Reject</button>
          <button type="button" disabled={isSubmitting || !resolvedToAgentId} onClick={() => resolve('approve')}>Approve</button>
        </div>
      </div>
    </section>
  )
}
```

Keep the first component compact and avoid a graph editor, but the approval/rejection loop must be functional in this task.

Create `src/components/task-event-card.tsx`:

```tsx
'use client'

import type { TaskEvent } from '@/shared/types'

export function TaskEventCard({ event }: { event: TaskEvent }) {
  const title = event.type.replaceAll('_', ' ')
  return (
    <div className="rounded-md border px-3 py-2 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{title}</span>
        <span className="text-xs text-muted-foreground">#{event.eventOrdinal}</span>
      </div>
      {'summary' in event.payload ? <p className="mt-1 text-muted-foreground">{event.payload.summary}</p> : null}
    </div>
  )
}
```

- [x] **Step 7: Render pending cards in chat panel**

In `src/components/chat-panel.tsx`, select current conversation pending handoffs from store and render:

```tsx
{pendingHandoffIds.map((id) => (
  <PendingHandoffCard
    key={id}
    conversationId={conversation.id}
    handoff={pendingHandoffs[id]}
    agents={agents}
    onResolved={(pendingId, status) => applyEvent({ type: 'handoff.resolved', conversationId: conversation.id, pendingId, status, timestamp: Date.now() })}
  />
))}
{taskEventIds.map((id) => (
  <TaskEventCard key={id} event={taskEvents[id]} />
))}
```

Place the block near existing pending writes/questions so approval work is visible before the message input.

- [x] **Step 8: Run UI checks**

Run:

```powershell
pnpm exec vitest run src/stores/app-store.test.ts
pnpm typecheck
pnpm lint
```

Expected: tests PASS, typecheck PASS, lint PASS.

- [x] **Step 9: Commit UI/API**

Run:

```powershell
git add src/app/api/conversations/[id]/pending-handoffs src/app/api/conversations/[id]/task-events src/components/pending-handoff-card.tsx src/components/task-event-card.tsx src/components/chat-panel.tsx src/stores/app-store.ts src/stores/app-store.test.ts
git commit -m "feat(ui): add pending handoff approval surface"
```

Expected: one UI/API commit.

---

## Task 10: End-To-End Deterministic Validation

**Files:**
- Create: `src/server/native-handoff-flow.test.ts`
- Modify: `docs/superpowers/specs/2026-06-20-agenthub-native-multi-agent-fusion-design.md` only if implementation reveals a confirmed contract correction.

- [x] **Step 1: Write deterministic flow test**

Create `src/server/native-handoff-flow.test.ts`:

```ts
import { describe, expect, it } from 'vitest'

import { buildDispatchKey, buildRequestKey, classifyHandoffRisk } from './handoff-risk'
import { canTransitionDispatchTaskState } from './task-event-service'
import type { AgentHandoffRequest } from '@/shared/types'

describe('native multi-agent handoff flow', () => {
  it('keeps result submission separate from completion', () => {
    expect(canTransitionDispatchTaskState('running', 'verifying')).toBe(true)
    expect(canTransitionDispatchTaskState('running', 'completed')).toBe(false)
    expect(canTransitionDispatchTaskState('verifying', 'completed')).toBe(true)
  })

  it('uses separate request and dispatch keys after user edits', () => {
    const request: AgentHandoffRequest = {
      id: 'hr_1',
      sourceTaskId: 't1',
      parentRunId: 'run_parent',
      fromAgentId: 'ag_frontend',
      suggestedToAgentId: 'ag_reviewer',
      suggestedToAgentMention: '@Reviewer',
      objective: 'Review implementation',
      summary: 'Ready for review',
      reason: 'Implementation complete',
      completed: ['Implemented button'],
      pending: ['Review button'],
      acceptanceCriteria: ['No blocker'],
      relevantFiles: ['src/button.tsx'],
      changedFiles: ['src/button.tsx'],
      artifactIds: [],
      evidence: [],
      requiredCapabilities: ['code_review'],
      requestedTools: ['fs_read'],
      requestedPermissions: ['workspace_read'],
      requestedActions: [],
      lineage: ['t1'],
      handoffDepth: 1,
      requestKey: '',
    }
    expect(buildRequestKey(request)).not.toBe(
      buildDispatchKey(request, {
        resolvedToAgentId: 'ag_reviewer',
        pending: ['Review button and mobile state'],
        acceptanceCriteria: ['No blocker'],
      }),
    )
  })

  it('does not auto-dispatch low risk when flag is off', () => {
    const request = {
      id: 'hr_1',
      sourceTaskId: 't1',
      parentRunId: 'run_parent',
      fromAgentId: 'ag_frontend',
      suggestedToAgentId: 'ag_reviewer',
      objective: 'Review',
      summary: 'Ready',
      reason: 'Boundary',
      completed: ['Done'],
      pending: ['Review'],
      acceptanceCriteria: ['No blocker'],
      relevantFiles: [],
      changedFiles: [],
      artifactIds: [],
      evidence: [],
      requiredCapabilities: ['code_review'],
      requestedTools: ['fs_read'],
      requestedPermissions: ['workspace_read'],
      requestedActions: [],
      lineage: ['t1'],
      handoffDepth: 1,
      requestKey: '',
    } satisfies AgentHandoffRequest
    const decision = classifyHandoffRisk(request, {
      autoDispatchEnabled: false,
      allowedAutoDispatchKinds: ['read_only'],
    })
    expect(decision.systemRiskLevel).toBe('low')
    expect(decision.decision).toBe('pending_approval')
  })

  it('creates pending approval for low risk when auto dispatch is disabled', async () => {
    const db = createInMemoryAgentHubDb()
    const fixture = await seedHandoffRequestFixture(db, { autoDispatchEnabled: false })
    await processTaskStatusToolReport(fixture.toolReportArgs)
    expect(await countRows(db, 'pending_handoffs')).toBe(1)
    expect(await latestTaskState(db, fixture.sourceDispatchTaskRowId)).toBe('waiting_approval')
    expect(await countEvents(db, ['handoff_requested', 'handoff_pending_approval'])).toBe(2)
  })

  it('auto dispatches low risk when policy allows it', async () => {
    const db = createInMemoryAgentHubDb()
    const fixture = await seedHandoffRequestFixture(db, { autoDispatchEnabled: true, allowedAutoDispatchKinds: ['read_only'] })
    await processTaskStatusToolReport(fixture.toolReportArgs)
    expect(await countRows(db, 'pending_handoffs')).toBe(0)
    expect(await countRows(db, 'dispatch_tasks')).toBe(2)
    expect(await sourceTaskState(db, fixture.sourceDispatchTaskRowId)).toBe('handed_off')
    expect(await sourceEventTypes(db, fixture.sourceDispatchTaskRowId)).toEqual([
      'handoff_requested',
      'handoff_approved',
      'handoff_dispatched',
    ])
    expect(await countEvents(db, ['handoff_dispatched', 'task_created'])).toBe(2)
  })

  it('approved pending handoff moves source task to handed_off', async () => {
    const db = createInMemoryAgentHubDb()
    const scheduler = fakeSchedulerQueue()
    const service = createPendingHandoffService({ db, eventPublisher: fakeEventPublisher(), scheduler })
    const fixture = await seedPendingHandoffFixture(db)
    await service.approveAndDispatchPendingHandoff(fixture.approvalArgs)
    expect(await sourceTaskState(db, fixture.sourceDispatchTaskRowId)).toBe('handed_off')
    expect(scheduler.enqueuedTaskIds()).toContain(fixture.expectedDispatchTaskRowId)
  })

  it('rejected pending handoff leaves waiting_approval for continuation or user input', async () => {
    const db = createInMemoryAgentHubDb()
    const service = createPendingHandoffService({ db, eventPublisher: fakeEventPublisher(), scheduler: fakeSchedulerQueue() })
    const fixture = await seedPendingHandoffFixture(db)
    await service.rejectPendingHandoff({ ...fixture.rejectionArgs, rejectionResolution: 'resume_source' })
    expect(await sourceTaskState(db, fixture.sourceDispatchTaskRowId)).not.toBe('waiting_approval')
  })

  it('uses event-level idempotency keys and real causation event ids', async () => {
    const db = createInMemoryAgentHubDb()
    const fixture = await seedHandoffRequestFixture(db, { autoDispatchEnabled: true, allowedAutoDispatchKinds: ['read_only'] })
    await processTaskStatusToolReport(fixture.toolReportArgs)
    const events = await sourceEvents(db, fixture.sourceDispatchTaskRowId)
    expect(events.map((event) => event.idempotencyKey)).toEqual([
      `${fixture.requestKey}:requested`,
      `${fixture.dispatchKey}:approved`,
      `${fixture.dispatchKey}:dispatched`,
    ])
    expect(events[1].causationId).toBe(events[0].id)
    expect(events[2].causationId).toBe(events[1].id)
  })

  it('allocates globally unique event ordinals across conversations', async () => {
    const db = createInMemoryAgentHubDb()
    const [a, b] = await seedTwoConversationEvents(db)
    expect(a.eventOrdinal).not.toBe(b.eventOrdinal)
  })

  it('reloads durable task events in eventOrdinal order after page refresh', async () => {
    const db = createInMemoryAgentHubDb()
    const fixture = await seedTaskEventsFixture(db)
    const response = await GETTaskEventsRoute(fixture.conversationId)
    expect(response.taskEvents.map((event) => event.type)).toEqual([
      'task_created',
      'task_assigned',
      'task_started',
      'handoff_requested',
      'handoff_pending_approval',
    ])
  })
})
```

- [x] **Step 2: Run full validation**

Run:

```powershell
pnpm exec vitest run src/server/native-handoff-flow.test.ts
pnpm test
pnpm typecheck
pnpm lint
```

Expected: all commands PASS.

- [x] **Step 3: Run build if local native bindings allow it**

Run:

```powershell
pnpm build
```

Expected: PASS. If it fails because local Electron `better-sqlite3` native binding is locked or missing Visual Studio C++ build tools, record the exact error in the final handoff and keep `pnpm test`, `pnpm typecheck`, and `pnpm lint` as the verified gates.

- [x] **Step 4: Commit validation**

Run:

```powershell
git add src/server/native-handoff-flow.test.ts
git commit -m "test(orchestrator): cover native handoff flow"
```

Expected: one validation commit.

---

## Self-Review Checklist

- [x] OpenSpec and numbered specs are updated before implementation code changes.
- [x] `report_task_status` excludes `result_submitted`; `result_submitted` is emitted after `report_task_result`.
- [x] `blocked` maps to `waiting_dependency`, `waiting_input`, `waiting_approval`, replanning, or `failed`.
- [x] Pending handoff approval and dispatch use a database transaction.
- [x] `requestKey` and `dispatchKey` are both present and used for separate idempotency checks.
- [x] `TaskEvent` is a typed union with per-event payload shapes.
- [x] Task event insert and current state update are atomic.
- [x] Task event CAS uses dispatch task row id, stateVersion, and lastEventSequence.
- [x] `AgentTaskStatusToolReport` is model-facing; `AgentTaskStatusReport` is internal after AgentRunner materializes system fields.
- [x] `handoff_requested`, pending creation, source task `waiting_approval`, and `handoff_pending_approval` are one transaction.
- [x] `handoff_approved` and `handoff_dispatched` are written on the source task event stream.
- [x] Low-risk handoffs create pending approval when auto-dispatch is disabled.
- [x] Auto-dispatch and user approval share `dispatchHandoffInTransaction`.
- [x] Auto-dispatch and user approval both move the source task to `handed_off`.
- [x] Rejected handoffs write `handoff_rejected` before transitioning by rejection policy.
- [x] Handoff approved/dispatched payloads allow optional `pendingHandoffId` for policy auto-dispatch.
- [x] SSE events are emitted only after transaction commit.
- [x] Handoff-created queued tasks are enqueued into Scheduler and recovered on startup.
- [x] `eventOrdinal` is SQLite autoincrement, not `MAX()+1`.
- [x] Task event `idempotencyKey` values are event-level keys, not bare request/dispatch keys reused across events.
- [x] `causationId` references real `TaskEvent.id` values.
- [x] Pending handoff service supports DB/event publisher/scheduler dependency injection for integration tests.
- [x] Manual approval recomputes persisted risk context against the edited target.
- [x] Missing capability/tool blockers return remediation actions, not `waiting_dependency`.
- [x] Risk classifier has deterministic hard-risk rules, scoring, and feature-flag gating.
- [x] Capabilities, requested tools, and permissions are normalized through registries.
- [x] Unknown registry values flow into risk reasons.
- [x] Conversation reload can fetch durable task events.
- [x] Conversation task event projection sorts by `eventOrdinal`.
- [x] Store handles `task.event` and renders minimal task event cards.
- [x] UI never shows green completed state until `task_completed` exists.
- [x] All new tests pass.

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-06-20-agenthub-native-multi-agent-fusion.md`. Two execution options:

1. Subagent-Driven (recommended) - dispatch a fresh subagent per task, review between tasks, fast iteration.
2. Inline Execution - execute tasks in this session using executing-plans, batch execution with checkpoints.

Which approach?
