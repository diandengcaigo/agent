# Design: Human-Agent Workspace

## System shape

WP7 should act as a composition layer over the existing project, task, approval, artifact, recovery, and audit surfaces.
It must unify operator context without introducing a parallel runtime, data store, or approval system.

## Core objects

- `WorkspaceViewModel`
- `WorkspaceProjectContext`
- `WorkspaceTaskSummary`
- `WorkspaceApprovalItem`
- `WorkspaceArtifactItem`
- `WorkspaceRecoveryItem`
- `WorkspaceTimelineEvent`

## First POC flow

1. Open the workspace for a selected organization and project.
2. Load project, goal, task, approval, artifact, and recovery context.
3. Normalize the data into a single view model.
4. Render a unified page with timeline and evidence.
5. Delegate all writes back to the existing domain services.

## Reused capabilities

- Project and task runtime provides the live execution graph.
- Approval Center provides durable review items.
- Artifact preview / diff / review provides artifact inspection.
- Recovery and replay services provide retry and rollback actions.
- Audit Log provides the evidence trail.
- Organization and RBAC isolation guard the read and action paths.

## UI and API

- UI route: `/v8/workspace`
- Optional scoped route: `/v8/workspace?projectId=<id>`

The First POC may reuse the existing project runtime APIs and should not invent a new task engine or a new artifact store.

## Feature flags

Default-off flags:

- `v8.workspace.enabled`
- `v8.workspace.approvals`
- `v8.workspace.artifacts`
- `v8.workspace.recovery`
- `v8.workspace.timeline`

When disabled, the workspace should return a controlled unavailable state rather than appearing released.

## Risks

- The workspace must not become a parallel runtime for tasks, approvals, or artifacts.
- Read paths must remain org-scoped and permission-aware.
- First POC scope must stay composed from existing services.
- Visual refresh and richer artifact rendering remain supporting dependencies, not the WP7 anchor.
