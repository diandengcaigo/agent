## ADDED Requirements

### Requirement: Runtime Plan Compile Gate SHALL compile approved graph drafts without execution

AgentHub SHALL compile a human-approved saved graph draft into a static plan record before enabling graph runtime execution.

#### Scenario: Approved saved draft is compiled
- **WHEN** an operator compiles a graph plan for a project with an APPROVED graph draft review
- **THEN** AgentHub SHALL select the reviewed `graph.draft.saved` event
- **AND** SHALL return static checks and plan shape without writing runtime or compile state.

#### Scenario: Compile result is visible in the graph gate
- **WHEN** saved graph draft review state changes for a project
- **THEN** the graph gate snapshot SHALL expose derived compile readiness and issue count.

#### Scenario: Compile requires approval
- **WHEN** no approved graph draft review exists for a project
- **THEN** AgentHub SHALL reject the compile request
- **AND** SHALL NOT append project events, approvals, or runtime records.

#### Scenario: Compile remains read-only
- **WHEN** a runtime plan is compiled
- **THEN** AgentHub SHALL NOT call LangGraph, AgentRunner dispatch, node retry, checkpoint resume, BullMQ, Redis, remote runners, or checkpoint replay execution paths.

#### Scenario: Static checks are deterministic
- **WHEN** a saved graph draft is compiled
- **THEN** AgentHub SHALL validate node id uniqueness, edge endpoint references, entry node existence, executor node presence, and guard presence
- **AND** SHALL include those checks in the compile record.
