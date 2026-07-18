# Spec: project-workspace

## ADDED Requirements

### Requirement: Task board vertical slice SHALL start from contracts

The project task board slice SHALL begin with `ProjectTaskContract`, `TaskBoardItem`, and `TaskDetail` contracts before any new write path is implemented.

#### Scenario: Task board fields are traceable
- **WHEN** the task board renders a field
- **THEN** that field is traceable to an existing row, a projection DTO, an append-only project event payload, or an explicitly deferred contract.

### Requirement: First implementation SHALL remain a narrow task board slice

The first implementation slice SHALL focus on `/projects/[id]/tasks` and SHALL NOT include Nuwa, Luban, graph orchestration, Autopilot patching, desktop automation, or remote runner fleet work.

#### Scenario: First slice scope stays bounded
- **WHEN** WP1 starts
- **THEN** the only required user-facing implementation target is the project task board with mock data, task detail projection, and controlled transition toward read projection.

### Requirement: Project events SHALL record task actions

Task state changes, review requests, blockers, assignment changes, and evidence updates SHALL be represented as project events before they are used to update materialized views.

#### Scenario: Task action writes an event
- **WHEN** a user or agent changes a task state
- **THEN** AgentHub writes a project event with an idempotency key and updates the task projection through a reducer or service boundary.

### Requirement: Roadmap status SHALL be updated after each work package

After WP0 and each later work package, the roadmap HTML SHALL be updated with status, evidence, residual risk, and next entry condition.

#### Scenario: Work package closes
- **WHEN** a work package is complete or partial
- **THEN** `docs/kaiwu-analysis/agenthub-optimization-roadmap.html` records the status update instead of relying on chat memory.
