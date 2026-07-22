## ADDED Requirements

### Requirement: Graph Runtime Gate SHALL start as a read-only projection

AgentHub SHALL expose Graph Runtime Gate as a read-only projection before enabling graph execution.

#### Scenario: Project task DAG is projected
- **WHEN** a project has tasks and task dependencies
- **THEN** AgentHub SHALL project task nodes and dependency edges
- **AND** SHALL NOT execute graph nodes.

#### Scenario: Human gates are projected
- **WHEN** a project has approvals
- **THEN** AgentHub SHALL project those approvals as human-gate nodes
- **AND** SHALL expose whether they are waiting, complete, or blocked.

#### Scenario: Checkpoints are projected
- **WHEN** a project has checkpoints
- **THEN** AgentHub SHALL project checkpoint nodes
- **AND** SHALL keep checkpoint resume execution out of this slice.

#### Scenario: Graph execution remains gated
- **WHEN** the graph projection is viewed
- **THEN** AgentHub SHALL NOT call LangGraph, AgentRunner dispatch, BullMQ, Redis, retry, patch, or remote runner execution paths.
