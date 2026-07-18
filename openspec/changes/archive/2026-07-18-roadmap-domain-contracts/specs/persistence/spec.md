# Spec: persistence

## ADDED Requirements

### Requirement: Existing tables SHALL remain authoritative

The contract pack SHALL reuse existing persistence foundations for projects, tasks, events, approvals, runs, tool invocations, artifacts, provenance, memories, checkpoints, dispatch tasks, task events, and pending handoffs.

#### Scenario: Contract maps to existing rows
- **WHEN** a contract field can be projected from an existing table
- **THEN** the implementation uses projection or event payloads instead of adding a new table or column.

### Requirement: New persistence SHALL be additive

Any future persistence changes from this roadmap SHALL be additive and SHALL NOT change existing row semantics without an explicit migration and rollback plan.

#### Scenario: Field cannot be projected
- **WHEN** a field cannot be derived from existing rows or events
- **THEN** the design must justify an additive nullable/default field or new table, feature flag the write path, and define rollback behavior.

### Requirement: Append-only events SHALL preserve facts

Project decisions, task actions, review decisions, recovery decisions, and memory source references SHALL be preserved as append-only events or source records.

#### Scenario: Decision is corrected
- **WHEN** a previous decision needs correction
- **THEN** AgentHub writes a compensating event rather than deleting or silently overwriting the original fact.

### Requirement: Projections SHALL be rebuildable

Task board, task detail, memory graph, graph run, route trace, handoff, and artifact registry projections SHALL be rebuildable from authoritative rows and events.

#### Scenario: Projection is stale
- **WHEN** a projection becomes stale or invalid
- **THEN** AgentHub can rebuild it without losing original project facts.
