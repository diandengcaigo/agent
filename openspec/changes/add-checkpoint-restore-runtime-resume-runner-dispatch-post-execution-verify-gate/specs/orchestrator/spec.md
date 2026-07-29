## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Dispatch Post-Execution Verify Gate

AgentHub MUST expose a read-only verification gate that validates runner execution-started evidence after checkpoint restore runtime resume runner dispatch execution adapter runs.

#### Scenario: Verify runner execution start evidence

- **GIVEN** runner execution-started audit event exists
- **AND** the event has a replay outbox row
- **AND** the payload includes checkpoint lineage, runner args, kill switch, execution policy, and run id
- **AND** the `agent_runs` row exists for that run id
- **AND** the `agent_runs` row matches conversation, agent, and trigger message lineage
- **WHEN** post-execution verification is requested
- **THEN** the service returns `status: "ready"`
- **AND** the response includes run id, agent run status, graph projection status, and evidence ids
- **AND** no AgentRunner call, queue enqueue, task/worker lease mutation, project event write, outbox write, or LangGraph execution occurs

#### Scenario: Block verification when run evidence is incomplete

- **GIVEN** runner execution-started audit event exists
- **BUT** the `agent_runs` row is missing or does not match lineage
- **WHEN** post-execution verification is requested
- **THEN** the service returns `status: "blocked"` with failed checks
- **AND** no AgentRunner call, queue enqueue, task/worker lease mutation, project event write, outbox write, or LangGraph execution occurs

#### Scenario: Project post-execution verification status into graph snapshot

- **GIVEN** runner execution-started evidence and replay outbox exist
- **WHEN** `/agentops/graphs` snapshot is read
- **THEN** graph projection reports post-execution verification `ready`
- **AND** otherwise graph projection reports post-execution verification `blocked`
