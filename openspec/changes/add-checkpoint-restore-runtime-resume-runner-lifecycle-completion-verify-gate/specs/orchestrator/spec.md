## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Lifecycle Completion Verify Gate

AgentHub MUST expose a read-only verification gate that validates runner lifecycle terminal evidence after checkpoint restore runtime resume runner dispatch post-execution verification is ready.

#### Scenario: Verify completed runner lifecycle evidence

- **GIVEN** runner dispatch post-execution verification is ready
- **AND** the `agent_runs` row exists for the recorded run id
- **AND** the run status is `complete` or `finalized`
- **AND** the run has a `finishedAt` timestamp
- **AND** the run has at least one complete output message or artifact reference
- **WHEN** lifecycle completion verification is requested
- **THEN** the service returns `status: "ready"`
- **AND** the response includes run id, terminal status, output evidence counts, and `recoveryRequired: false`
- **AND** no AgentRunner retry, queue enqueue, task/worker lease mutation, project event write, outbox write, or LangGraph execution occurs

#### Scenario: Block lifecycle verification while run is not terminal

- **GIVEN** runner dispatch post-execution verification is ready
- **BUT** the `agent_runs` row is not in a terminal status
- **WHEN** lifecycle completion verification is requested
- **THEN** the service returns `status: "blocked"` with failed lifecycle checks
- **AND** no AgentRunner retry, queue enqueue, task/worker lease mutation, project event write, outbox write, or LangGraph execution occurs

#### Scenario: Verify failed terminal lifecycle as recovery required

- **GIVEN** runner dispatch post-execution verification is ready
- **AND** the `agent_runs` row has status `failed`, `aborted`, or `cancelled`
- **AND** the run has a `finishedAt` timestamp and error evidence
- **WHEN** lifecycle completion verification is requested
- **THEN** the service returns `status: "ready"` and `recoveryRequired: true`
- **AND** the service does not retry the run automatically

#### Scenario: Project lifecycle completion status into graph snapshot

- **GIVEN** runner terminal lifecycle evidence exists
- **WHEN** `/agentops/graphs` snapshot is read
- **THEN** graph projection reports lifecycle completion verification `ready`
- **AND** otherwise graph projection reports lifecycle completion verification `blocked`
