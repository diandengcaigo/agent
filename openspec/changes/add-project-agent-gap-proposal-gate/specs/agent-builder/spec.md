## ADDED Requirements

### Requirement: Project Agent Gap Gate SHALL explain uncovered queue work

AgentHub SHALL derive bounded Nuwa draft candidates from project work that lacks current agent capability coverage.

#### Scenario: Ready task has no suitable agent coverage
- **WHEN** a project has ready queue work without an assignee
- **AND** no current agent advertises the required capability inferred for that work
- **THEN** `GET /api/projects/[id]/agent-gaps` SHALL return a queue-gap draft record
- **AND** the record SHALL include the requested capability, proposed agent name, role boundary, required tools, and project memory scope.

#### Scenario: Existing agent already covers the work
- **WHEN** a ready task is already covered by an existing agent capability
- **THEN** AgentHub SHALL NOT return a queue-gap draft for that task.

### Requirement: Project Agent Gap Proposals SHALL stay non-executing

AgentHub SHALL let operators generate a reviewed draft proposal from a queue gap without creating, assigning, or executing an agent.

#### Scenario: Operator generates a draft proposal from a live queue gap
- **WHEN** the operator submits a valid queue-gap draft candidate to `POST /api/projects/[id]/agent-gaps/proposals`
- **THEN** AgentHub SHALL return a reviewed proposal with `approvalState=draft`
- **AND** SHALL NOT persist an agent row
- **AND** SHALL NOT assign the proposal to a task
- **AND** SHALL NOT enqueue or execute runtime work.

#### Scenario: Queue gap becomes stale
- **WHEN** the submitted queue-gap candidate no longer matches the current uncovered work
- **THEN** AgentHub SHALL reject the proposal request
- **AND** SHALL NOT create any runtime side effect.
