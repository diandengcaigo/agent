# Tasks: Roadmap Domain Contracts

## WP0 Contract Pack

- [x] Create the OpenSpec change and keep it scoped to contracts, gates, and first-slice planning.
- [x] Define D1 domain contracts for task board and task detail projections.
- [x] Define D1 deferred contracts for agent drafts, tool manifests, capability cards, memory nodes, graph runs, checkpoints, and handoff packets.
- [x] Define D2 endpoint map for task board, task detail, review queue, agent gaps, tool workshop, memory graph, route trace, graph run, and SSE resume.
- [x] Define D2 event map, error envelope, and reducer matrix.
- [x] Define D3 policy decision schema, approval states, audit fields, and high-risk action inventory.
- [x] Define D4 dependency ADR template and reuse gate.
- [x] Define D5 eval pack structure and minimum sample inventory.
- [x] Define D6 feature flag matrix, rollback runbook requirements, and kill-switch policy.
- [x] Define D7 performance and cost budget table.
- [x] Define D8 first vertical slice scope and explicit exclusions.
- [x] Add fixtures for the first slice: one project, three tasks, one run, one artifact, one approval, one checkpoint, and one handoff.
- [x] Update `docs/kaiwu-analysis/agenthub-optimization-roadmap.html` after WP0 status changes.

## WP1 Entry Criteria

- [x] Contract Gate passes for `ProjectTaskContract`, `TaskBoardItem`, `TaskDetail`, endpoint map, event map, and error envelope.
- [x] Safety Gate passes for task board write actions.
- [x] Reuse Gate passes for any new runtime dependency.
- [x] Evidence Gate defines the task board smoke/eval evidence.
- [x] Slice Gate confirms `/projects/[id]/tasks` mock UI is the only first implementation target.

## WP1 Task Board UI Slice

- [x] Add contract-driven Kanban preview to `/projects/[projectId]/tasks`.
- [x] Add task detail preview backed by `TaskBoardItem` evidence and acceptance criteria.
- [x] Preserve the existing controlled create/claim/complete task panel.
- [x] Browser-verify the page with Playwright screenshot evidence.
- [x] Add Safety Gate tests for real task board write actions before marking WP1 fully done.

## WP2 Task API Projection

- [x] Add `TaskBoardItem` projection to `GET /api/projects/[id]/tasks` without removing the legacy `tasks` payload.
- [x] Add `GET /api/projects/[id]/tasks/[taskId]` backed by `TaskDetail` projection.
- [x] Validate list/detail projection with route tests and runtime API smoke.
- [x] Add project event reducer tests for task status and review projection.
- [x] Attach run, artifact, and review evidence into `TaskDetail`.

## WP3 Review And Evidence

- [x] Add project review queue projection backed by existing `review_results`, project tasks, approvals, and artifact provenance.
- [x] Add `GET /api/projects/[id]/review-queue` with `ReviewQueueItem` response.
- [x] Add `POST /api/projects/[id]/review-queue/[reviewId]/resolve` with `task.review_resolved` event evidence.
- [x] Add `/projects/[projectId]/reviews` UI page with evidence refs, approval blockers, and approve/reject/needs-evidence controls.
- [x] Validate WP3 with service, route, bootstrap, typecheck, page smoke, and API smoke.

## WP4-WP7 Reuse-First Slice Plan

- [x] Run multi-agent sidecar review for WP4-WP7 existing reusable foundations and scope risks.
- [x] WP4: Add read-only Capability Index from AgentDraft, tool registry, tool gateway, and invocation receipts.
- [x] WP5: Add project-scoped Memory Graph projection from project memories, events, tasks, artifacts, and evidence refs.
- [x] WP6: Harden SSE protocol with event id, Last-Event-ID, replay buffer, and stream metrics before runner/autopilot automation.
- [x] WP7: Add mobile project task dashboard and keep Nuwa/Luban/Graph as gated productized entry points.
- [x] WP0-WP7 integration review: verify key project pages, APIs, SSE resume, mobile token gate, focused tests, typecheck, and mobile build.

## Explicitly deferred

- [ ] Nuwa agent creation runtime.
- [ ] Luban tool generation runtime.
- [ ] React Flow graph orchestration runtime.
- [ ] Autopilot code patching runtime.
- [ ] Remote runner fleet.
- [ ] Desktop automation beyond existing controlled planning.

## Archive Readiness

- [x] Confirm WP0-WP7 implementation and integration review tasks are complete.
- [x] Confirm deferred runtime items remain intentionally gated and should not block this slice.
- [x] Confirm archive requires OpenSpec CLI validate/sync or explicit manual approval before moving the change.
