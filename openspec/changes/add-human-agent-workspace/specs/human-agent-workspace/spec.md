# Spec: human-agent-workspace

## Requirements

### Requirement: Unified workspace route

AgentHub MUST expose a human-agent workspace page at `/v8/workspace` and MAY accept `projectId` as a scope parameter for the selected project context.

#### Scenario: Project-scoped workspace
- **WHEN** a user opens `/v8/workspace?projectId=<id>`
- **THEN** the workspace loads that project context and does not mix in unrelated projects.

### Requirement: Unified workspace view

The workspace MUST present project, goal, task, approval, artifact, recovery, and timeline context in one composition surface.

#### Scenario: Operator reviews the workspace
- **WHEN** a user opens the workspace
- **THEN** they can inspect the live project context, current tasks, approvals, artifacts, and recovery state in one place.

### Requirement: Delegated domain actions

The workspace MUST delegate approval, retry, recovery, and review actions to existing domain services and MUST NOT introduce a parallel task, approval, or artifact runtime.

#### Scenario: Retry uses existing recovery flow
- **WHEN** a user retries a failed task from the workspace
- **THEN** the action uses the existing recovery or replay service instead of a new execution engine.

### Requirement: Organization isolation

Workspace reads and actions MUST remain scoped to the selected organization and project and MUST NOT leak cross-organization data.

#### Scenario: Cross-org data stays hidden
- **WHEN** a user requests workspace content for one organization
- **THEN** records from another organization are excluded before the view model is returned.

### Requirement: Permission checks

Workspace read and action paths MUST enforce permission checks for approvals, artifacts, recovery, and timeline access.

#### Scenario: Unauthorized user is blocked
- **WHEN** a user without the required permission opens the workspace or triggers a protected action
- **THEN** AgentHub returns `401` or `403` as appropriate.

### Requirement: Feature flags

Workspace capabilities MUST remain behind default-off feature flags until explicitly enabled.

#### Scenario: Default-off surface
- **WHEN** the workspace flags are disabled
- **THEN** the workspace returns a controlled unavailable state and does not appear released.

### Requirement: No parallel runtime

The First POC MUST reuse the existing project, approval, artifact, recovery, and audit surfaces and MUST NOT create a separate execution subsystem.

#### Scenario: Existing services remain authoritative
- **WHEN** the workspace loads or mutates state
- **THEN** it uses existing services as the source of truth and keeps the workspace as a composition layer.
