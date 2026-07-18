# Design: Roadmap Domain Contracts

## System shape

This change is a planning and contract layer over the existing AgentHub runtime. It must reuse existing tables, services, specs, and UI surfaces before introducing new runtime structures.

The first implementation target after this change is the task board vertical slice:

```text
/projects/[id]/tasks mock UI
  -> ProjectTaskContract / TaskBoardItem / TaskDetail
  -> task API projection
  -> project event writes
  -> run / artifact / review projection
  -> HTML roadmap status update
```

## Existing authoritative foundations

- `src/db/schema.ts`
- `specs/08-db-schema.md`
- `project_tasks`
- `project_events`
- `project_event_outbox`
- `project_approvals`
- `project_checkpoints`
- `project_recovery_decisions`
- `agent_runs`
- `tool_invocations`
- `dispatch_tasks`
- `task_events`
- `pending_handoffs`
- `artifacts`
- `artifact_provenance`
- `project_memories`
- `session_retros`
- `agent-draft-schema.ts`
- `capability-registry.ts`

## Domain contracts

The first contract pack should define TypeScript and Zod-friendly schemas for:

- `ProjectTaskContract`
- `TaskBoardItem`
- `TaskDetail`
- `TaskPlanContract`
- `ReviewResultContract`
- `AgentDraftRecord`
- `ToolManifestContract`
- `CapabilityCard`
- `ProjectMemoryNode`
- `GraphRunContract`
- `CheckpointContract`
- `HandoffPacket`
- `EndpointContract`
- `ApiErrorEnvelope`
- `ProjectEventPayloadMap`
- `StreamEventExtensionMap`
- `PolicyDecision`
- `ADR-ReuseDecision`

These contracts should initially be DTOs, projection schemas, event payloads, or planning artifacts. They should not force a migration unless a field cannot be derived from existing rows or append-only events.

## Persistence strategy

1. Contract only: add schemas and fixtures before database changes.
2. Projection DTO: map UI fields from existing rows.
3. Event payload: write status changes and decisions to append-only project events.
4. Additive migration only: add nullable/default fields or new tables only when projections are insufficient.
5. Backfill through idempotent scripts if needed.
6. Gate all writes behind feature flags.

## API and event strategy

Every planned UI surface needs a boundary map with:

- `list`
- `detail`
- `action`
- `stream`
- `error`

Every action must define:

- method and path
- request schema
- response schema
- error envelope
- permission requirement
- event payload
- reducer effect
- idempotency key behavior

Project facts belong in `project_events` and durable tables. SSE is the live transport and must not become the only source of truth.

## Safety strategy

High-risk operations must require policy evaluation before execution. The policy input shape is:

- actor
- action
- resource
- context
- risk
- requested capability

The policy output shape is:

- decision
- required approval
- denial reason
- audit fields
- rollback or disable reference

Writes, tool generation, external publish, shell execution, database migration, desktop automation, and Autopilot patching must not bypass this boundary.

## Reuse strategy

Runtime dependencies must pass a reuse ADR before being added. The ADR must cover:

- license
- maintenance activity
- TypeScript support
- Next.js / Node compatibility
- runtime and bundle cost
- security exposure
- adapter boundary
- replacement cost
- spike result
- fallback plan

External libraries must be isolated behind adapters, hooks, or services and must not become AgentHub's authoritative domain model.

## Evidence strategy

Before any stage is marked done, it must have relevant evidence:

- contract tests
- API tests
- reducer tests
- Playwright or browser smoke checks
- eval samples
- performance or cost baseline
- flag-off smoke
- rollback runbook

The first eval pack may be documentation-first, but it must define sample names, inputs, expected outputs, stop conditions, risk, and source.

## First vertical slice

The first implementation slice is intentionally narrow:

- Build `/projects/[id]/tasks` as a task board surface.
- Use mock data first.
- Map from existing `ProjectTaskRow` into `TaskBoardItem`.
- Add `TaskDetail` projection.
- Use existing project task APIs where possible.
- Only add controlled write actions after D1/D2/D3/D6 gates pass.
- Keep Nuwa, Luban, Graph, Autopilot, desktop automation, and remote runner work gated.
