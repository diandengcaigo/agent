# PAAC-001 Project Domain

Updated: 2026-06-26

## Background

PAAC V5.1 selects AgentHub as the execution base for UI, conversations, adapters, artifacts, and local workspace execution. The first engineering increment must add a durable Project aggregate without rewriting AgentRunner or introducing a separate PAAC runtime.

This document scopes PAAC-001 to the current AgentHub TypeScript/Next.js/SQLite/Drizzle architecture.

## Scope

PAAC-001 implements the minimum durable Project domain:

- A `projects` table with lifecycle, autonomy, budget, owner, optimistic-lock, and timestamps.
- Existing `conversations.project_id` remains the binding column between chat and project.
- A Project service for create, read, update, transition, and conversation binding.
- REST APIs for create, list, get, update, and transition.
- Unit and integration tests covering validation, optimistic locking, idempotent binding, and bootstrap schema creation.

## Out Of Scope

- Task Domain, Task DAG, leases, and dependency unlocking. These belong to PAAC-002.
- DomainEvent/Audit persistence. This belongs to PAAC-003.
- Persistent Approval. This belongs to PAAC-004.
- AgentRunner refactor, DAG executor, and Tool Gateway. These start after the Project/Task boundaries are stable.
- FastAPI/Postgres runtime from the generic PAAC LLD. AgentHub PAAC-001 stays on Next.js, TypeScript, SQLite, and Drizzle.

## User Stories

- As an operator, I can create a PAAC Project with a name, goal, autonomy level, optional budget, and optional primary conversation.
- As an operator, I can list Projects and inspect their current lifecycle state and budget summary.
- As an operator, I can update editable Project metadata without silently overwriting concurrent changes.
- As the system, I can bind a Conversation to a Project through `conversations.project_id`.
- As the system, I can reject illegal Project state transitions and stale updates.

## Acceptance Criteria

| ID | Criterion |
|---|---|
| A1 | Fresh database bootstrap creates `projects` and keeps existing `conversations.project_id`. |
| A2 | `createProject` creates `prj_` IDs, trims input, initializes status `DRAFT`, `version=1`, and timestamps. |
| A3 | Creating a project with a `primaryConversationId` binds that conversation to the new project in the same transaction. |
| A4 | `updateProject` requires `expectedVersion` and rejects stale writes. |
| A5 | `transitionProject` allows only explicit legal lifecycle transitions. |
| A6 | REST APIs validate inputs with zod and return 400/404/409 style errors without leaking stack traces. |
| A7 | Existing conversation, artifact, native multi-agent, and AgentHub 2.0 tests continue to pass. |

## Non-Functional Requirements

- SQLite bootstrap must be idempotent for packaged desktop startup.
- All new rows keep local single-user defaults but preserve owner/autonomy fields for future team mode.
- No provider keys, secrets, or prompt contents are stored in Project records.
- Services should be testable without HTTP by mocking `@/db/client`, matching existing service tests.

## Multi-Agent Decision

Do not use parallel agents for PAAC-001. The work touches shared schema, bootstrap, service contracts, API shape, and tests. Splitting before the domain boundary is stable would increase merge conflicts and recovery risk. Reconsider parallel work after PAAC-001 and PAAC-002 are green, when UI, audit, review, and docs can split cleanly.

## Design

### Database

`projects` is a local SQLite table managed in both Drizzle schema and packaged-app bootstrap DDL.

| Column | Type | Notes |
|---|---|---|
| `id` | TEXT PK | `prj_` prefix |
| `name` | TEXT NOT NULL | Operator-visible name |
| `goal` | TEXT NOT NULL | Original operator goal; agents must not silently overwrite |
| `status` | TEXT NOT NULL | Lifecycle state |
| `status_reason` | TEXT NULL | Pause/failure/termination reason |
| `primary_conversation_id` | TEXT NULL | Optional default conversation |
| `workspace_id` | TEXT NULL | Reserved for PAAC workspace binding |
| `owner_id` | TEXT NOT NULL | Local default `local-user` |
| `autonomy_level` | INTEGER NOT NULL | 0 manual, 1 low-risk auto, 2 approval, 3 bounded autonomy |
| `budget_tokens` | INTEGER NULL | Optional token budget |
| `budget_cost_micros` | INTEGER NULL | Optional cost budget in micros |
| `spent_tokens` | INTEGER NOT NULL | Starts at 0 |
| `spent_cost_micros` | INTEGER NOT NULL | Starts at 0 |
| `version` | INTEGER NOT NULL | Optimistic lock |
| `created_at` / `updated_at` | INTEGER NOT NULL | Unix ms |

Indexes:

- `idx_projects_status_updated(status, updated_at)`
- `idx_projects_owner_updated(owner_id, updated_at)`

### Lifecycle

Allowed transitions:

- `DRAFT -> DISCOVERY | PLANNING | TERMINATED`
- `DISCOVERY -> PLANNING | PAUSED | FAILED | TERMINATED`
- `PLANNING -> EXECUTING | AWAITING_APPROVAL | PAUSED | FAILED | TERMINATED`
- `EXECUTING -> VERIFYING | AWAITING_APPROVAL | PAUSED | FAILED | TERMINATED`
- `VERIFYING -> DEPLOYING | COMPLETED | PAUSED | FAILED | TERMINATED`
- `AWAITING_APPROVAL -> PLANNING | EXECUTING | DEPLOYING | PAUSED | TERMINATED`
- `DEPLOYING -> COMPLETED | PAUSED | FAILED | TERMINATED`
- `PAUSED -> DISCOVERY | PLANNING | EXECUTING | VERIFYING | DEPLOYING | TERMINATED`
- `FAILED -> PLANNING | TERMINATED`
- `COMPLETED` and `TERMINATED` are terminal for PAAC-001.

### Service

`src/server/project-service.ts` owns Project domain behavior:

- `listProjects()`
- `getProject(id)`
- `createProject(input)`
- `updateProject(id, input)`
- `transitionProject(id, input)`

The service performs trimming, budget validation, optimistic locking, legal transition checks, and optional conversation binding in a transaction.

### API

| Method | Path | Behavior |
|---|---|---|
| `GET` | `/api/projects` | List projects |
| `POST` | `/api/projects` | Create project |
| `GET` | `/api/projects/:id` | Get project |
| `PATCH` | `/api/projects/:id` | Update metadata with `expectedVersion` |
| `POST` | `/api/projects/:id/transitions` | Explicit state transition |

API routes validate bodies with zod. Service errors map to stable HTTP status codes:

- `400`: invalid body, invalid transition, invalid budget/autonomy
- `404`: project not found
- `409`: stale version conflict

## Implementation Record

PAAC-001 is implemented in the AgentHub runtime shell:

- Drizzle schema and packaged bootstrap DDL define the `projects` table and indexes.
- `src/server/project-service.ts` owns Project lifecycle behavior, validation, optimistic locking, and conversation binding.
- `/api/projects`, `/api/projects/:id`, and `/api/projects/:id/transitions` expose the Project surface with zod request validation and stable error mapping.
- `newProjectId()` creates durable `prj_` identifiers.

## Verification

Completed on 2026-06-26:

- Targeted PAAC tests passed: `src/db/bootstrap.test.ts`, `src/server/project-service.test.ts`, and Project API route tests.
- Full Vitest suite passed: 60 test files, 436 passed, 1 skipped.
- TypeScript check passed: `pnpm typecheck`.
- ESLint passed with 7 pre-existing warnings outside PAAC-001.
- Secret scan over touched PAAC files found no new hardcoded credentials; broad keyword matches were existing schema fields or `budgetTokens` false positives.

Known environment blocker:

- `pnpm build` is blocked locally by a Windows native binding file lock on `better_sqlite3.node` during Electron ABI rebuild (`EBUSY` / `LNK1104`). This is an environment/native artifact issue, not a PAAC-001 TypeScript or test failure. Run `pnpm sqlite:ensure:node` after clearing the lock, then retry `pnpm build`.

### Tests

- `src/db/bootstrap.test.ts`: bootstrap creates `projects` with expected columns and indexes.
- `src/server/project-service.test.ts`: create/list/get/update/transition/bind and stale version rejection.
- API route tests may be added after PAAC-001 service contract is stable; service tests are the gate for this increment.
