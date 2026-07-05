# PAAC-002 To PAAC-004 Task, Event, And Approval Domains

Updated: 2026-06-28

## Scope

This increment extends the PAAC runtime inside AgentHub with the minimum durable domains needed after PAAC-001 Project Domain:

- PAAC-002 Task Domain: project tasks, DAG dependencies, ready-task leases, and downstream unlock.
- PAAC-003 Event/Audit Domain: project-scoped append-only events with idempotency keys.
- PAAC-004 Persistent Approval Domain: project approval requests with optimistic-lock resolution.

The implementation stays in the current Next.js, TypeScript, SQLite, and Drizzle architecture.

## Implementation Record

### PAAC-002 Task Domain

- `project_tasks` stores durable work items for a Project.
- `project_task_dependencies` stores DAG edges between project tasks.
- `src/server/paac-task-service.ts` creates tasks, lists tasks, claims the next ready task with a lease, completes a task, and unlocks downstream tasks when all dependencies are complete.
- Project/task lifecycle changes now append project events automatically so the audit timeline reflects create, claim, complete, and downstream-unlock activity.
- APIs:
  - `GET /api/projects/:id/tasks`
  - `POST /api/projects/:id/tasks`
  - `POST /api/projects/:id/tasks/claim`
  - `POST /api/project-tasks/:id/complete`

### PAAC-003 Event/Audit Domain

- `project_events` stores project-scoped append-only audit events.
- `src/server/paac-event-service.ts` appends events and returns an existing event for repeated `(projectId, idempotencyKey)` writes.
- API:
  - `GET /api/projects/:id/events`

### PAAC-004 Persistent Approval Domain

- `project_approvals` stores durable approval requests and resolution records.
- `src/server/paac-approval-service.ts` creates pending approvals and resolves them to `APPROVED`, `REJECTED`, or `CANCELLED` with optimistic locking.
- Approval lifecycle changes now append project events automatically so approval requests and resolutions appear in the audit timeline.
- APIs:
  - `GET /api/projects/:id/approvals`
  - `POST /api/projects/:id/approvals`
  - `POST /api/project-approvals/:id/resolve`

### Management UI

- `/management` includes a Projects panel for creating PAAC Projects, selecting the active Project, creating tasks, claiming ready tasks, completing tasks, creating approvals, resolving approvals, and viewing project events.

## Acceptance Criteria

| ID | Criterion | Status |
|---|---|---|
| A1 | Fresh database bootstrap creates task, dependency, event, and approval tables. | Done |
| A2 | Creating a task with no dependencies starts as `READY`; with dependencies starts as `WAITING_DEPENDENCY`. | Done |
| A3 | Ready task claim sets `RUNNING`, records lease owner, and prevents a second active claim. | Done |
| A4 | Completing upstream tasks unlocks downstream tasks only after all dependencies are `COMPLETED`. | Done |
| A5 | Project events are listed in ordinal order and repeated idempotency keys return the existing event. | Done |
| A6 | Approval resolution requires the expected version and rejects stale writes. | Done |
| A7 | API routes validate request bodies and map conflicts to stable HTTP status codes. | Done |
| A8 | Management UI exposes Project/Task/Approval/Event operations without requiring raw API calls. | Done |

## Verification

Completed on 2026-06-26:

- PAAC target test suite passed: 14 files, 40 tests.
- `pnpm typecheck` passed.
- Full Vitest suite passed: 69 files, 457 passed, 1 skipped.
- `pnpm lint` passed with 7 existing warnings.
- `pnpm build` passed, followed by `pnpm sqlite:ensure:node`.
- Native handoff/blocker Playwright passed: 7 passed.
- Provider smoke readiness check passed as a command but reports automated smoke ready = no because provider/model configuration is absent.
- Gated provider smoke Playwright skipped 1 test because provider configuration is absent.
- Playwright management smoke loaded `/management` and created a PAAC Project through the UI.
- Local dev server was restarted at `http://127.0.0.1:3000/` after E2E validation.
- The PAAC project/task/approval/event loop is now wired at the service layer; the remaining release gate is the existing formal Native Multi-Agent v1.0 provider evidence path and `/audit` review for any new provider data.

Updated on 2026-06-28:

- Event audit wiring now runs automatically from `project-service`, `paac-task-service`, and `paac-approval-service`.
- Focused regression tests passed: `src/server/project-service.test.ts`, `src/server/paac-task-service.test.ts`, `src/server/paac-approval-service.test.ts`, `src/server/paac-event-service.test.ts`, and the related PAAC API route tests.
- `pnpm typecheck` passed.
- `pnpm lint` passed with existing warnings only.
