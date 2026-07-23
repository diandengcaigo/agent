## ADDED Requirements

### Requirement: Checkpoint Replay Preview Gate SHALL preview replay without mutation

AgentHub SHALL provide a read-only preview of checkpoint replay inputs and blockers before enabling any resume or recovery execution.

#### Scenario: Latest checkpoint replay is previewed
- **WHEN** an operator requests replay preview for a project without selecting a checkpoint
- **THEN** AgentHub SHALL select the latest project checkpoint
- **AND** SHALL return replay steps, issue list, checkpoint cursor, and current compile readiness.

#### Scenario: Preview is visible in graph gate
- **WHEN** checkpoints exist for a project
- **THEN** the graph gate snapshot SHALL expose replay preview readiness, issue count, and checkpoint id.

#### Scenario: Missing checkpoint blocks preview
- **WHEN** no checkpoint exists for the requested project
- **THEN** AgentHub SHALL return a blocked replay preview
- **AND** SHALL NOT create checkpoint, recovery decision, project event, run, lease, queue, or outbox records.

#### Scenario: Preview remains read-only
- **WHEN** replay preview is generated
- **THEN** AgentHub SHALL NOT restore checkpoint state, modify project tasks, alter runner state, call AgentRunner dispatch, retry nodes, resume checkpoints, or run remote workers.
