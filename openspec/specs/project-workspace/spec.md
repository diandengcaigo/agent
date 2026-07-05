# Project Workspace

## Purpose

Defines the project-first workspace surface, including project creation, project detail navigation, and the task / approval / artifact / audit / recovery views that sit on top of the persisted PAAC project tables.

## Requirements

### Requirement: Project workspace SHALL be routed as first-class pages

AgentHub MUST expose `/projects`, `/projects/new`, and `/projects/[projectId]` as user-facing entry points, with nested routes for `requirements`, `architecture`, `tasks`, `approvals`, `artifacts`, `audit`, and `recovery`.

#### Scenario: User opens the project area
- **WHEN** the user navigates to `/projects`
- **THEN** the app shows a project list with a clear create action
- **AND** each project links to its detail and stage pages.

### Requirement: Project creation SHALL collect intake and budget intent

The project create wizard MUST capture the project name, goal, scope notes, technical preference notes, autonomy level, budget intent, and risk confirmation before creating the project record.

#### Scenario: User submits a new project
- **WHEN** the wizard is submitted
- **THEN** AgentHub persists the core project fields through the project API
- **AND** the intake summary remains visible on the project detail page.

### Requirement: Project detail SHALL show execution context

The project detail page MUST render the project status, phase navigation, current stage, pending approvals, risk, budget, and recent run or event state from persisted data.

#### Scenario: Project is in flight
- **WHEN** the project has tasks, approvals, and events
- **THEN** the overview page shows the current execution snapshot
- **AND** users can jump into the stage-specific subpages without going back to `/management`.

### Requirement: Task pages SHALL respect dependency and lease state

Task views MUST display dependency relationships, waiting states, lease ownership, lease expiry, and completion status based on the project task tables.

#### Scenario: A task is waiting on an upstream dependency
- **WHEN** the task has unresolved dependencies
- **THEN** the task page shows it as blocked
- **AND** it must not be presented as runnable.

### Requirement: Approval pages SHALL surface request context

Approval views MUST show the request payload, risk level, status, resolver, and decision reason, and they SHOULD present the approval as a recoverable workflow state rather than a callback detail.

#### Scenario: A pending approval exists
- **WHEN** the approvals page loads
- **THEN** the pending approval stays visible after refresh
- **AND** its request and decision metadata remain inspectable.

### Requirement: Approval details SHALL be inspectable by id

Project approval items SHOULD link to a dedicated detail page that exposes request, decision, version, and recovery metadata for audit and recovery workflows.

#### Scenario: User opens a single approval
- **WHEN** the user clicks an approval id
- **THEN** the app shows a stable detail page for that approval
- **AND** the page includes the persisted request and decision payloads
- **AND** it surfaces a request hash plus the linked task or recovery context needed to reopen the execution path.

### Requirement: Recovery pages SHALL expose checkpoint and recovery history

Recovery views MUST show checkpoint snapshots, recovery decisions, and operator actions for releasing leases or requeueing failed tasks.

#### Scenario: Operator opens recovery center
- **WHEN** the recovery page loads
- **THEN** the page shows the latest checkpoint history and recovery decision log
- **AND** the operator can create a new checkpoint or trigger lease recovery actions from the same surface.

### Requirement: Golden path seeding SHALL create a standard demo project

The project creation surface SHOULD offer a Todo Web App seed action that creates a project with a starter PRD artifact, task DAG, approval, checkpoint, and release manifest.

#### Scenario: User seeds the template
- **WHEN** the user clicks the golden path seed action
- **THEN** AgentHub creates a project with a standard todo-oriented task graph
- **AND** it binds or creates a primary conversation so the starter PRD artifact can be materialized
- **AND** the project detail page can immediately show tasks, approvals, audit, recovery, and artifact history.

### Requirement: Artifact and audit pages SHALL stay project-scoped

Project artifact and audit pages MUST scope to the selected project, using the primary conversation or project-linked rows as the source of truth.

#### Scenario: User opens project artifacts
- **WHEN** the project has a linked conversation
- **THEN** the artifact page shows only artifacts for that project context
- **AND** each artifact links back to its version or preview view.
