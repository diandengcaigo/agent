# 18. Project Workspace

## Goal

Project Workspace is the project-first control surface for PAAC work. It replaces the old attachment-style view with explicit project intake, project status, task DAG, approvals, artifacts, audit history, and recovery entry points.

## Scope

### Included

- `/projects`
- `/projects/new`
- `/projects/[projectId]`
- `/projects/[projectId]/requirements`
- `/projects/[projectId]/architecture`
- `/projects/[projectId]/tasks`
- `/projects/[projectId]/approvals`
- `/projects/[projectId]/artifacts`
- `/projects/[projectId]/audit`
- `/projects/[projectId]/recovery`
- `project-create-wizard`

### Existing data used

- `projects`
- `project_tasks`
- `project_task_dependencies`
- `project_events`
- `project_approvals`
- `artifacts`
- `conversations`

### New behavior

- Projects become a first-class entry in the app shell.
- The list page defaults to an overview of live projects instead of a management-only backlog.
- The create wizard collects goal, scope, technical preference, autonomy level, budget, and a risk confirmation step.
- The detail page exposes the current project status and links to stage-specific pages.
- Task pages show dependency state and lease state.
- Approval pages preserve pending records across refresh and expose the request payload.
- Approval detail pages show request hashes and recovery context for reopening the affected execution path.
- Artifact pages scope to the project conversation and surface version history or preview links.
- Audit and recovery pages present persisted project events and recovery-relevant state.
- Recovery page keeps checkpoint snapshots and recovery decisions persisted across refresh.
- Project creation includes an optional Todo Web App golden-path seed that materializes starter tasks, approval, checkpoint, and release manifest.
- The golden-path seed also binds or creates a primary conversation so the starter PRD artifact can be created with the project.

## Acceptance

- A user can create a project and move directly to the project detail page.
- A user can inspect the stage pages without returning to `/management`.
- Current task, approval, artifact, and event state is visible from persisted rows.
- The feature can be validated from the live repository without relying on chat attachments.
