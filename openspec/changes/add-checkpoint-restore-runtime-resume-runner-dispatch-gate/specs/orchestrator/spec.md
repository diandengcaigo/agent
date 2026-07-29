## ADDED Requirements

### Requirement: Checkpoint Restore Runtime Resume Runner Dispatch Gate

AgentHub MUST expose a read-only runner dispatch gate that derives candidate `AgentRunner.run` arguments only after checkpoint restore runtime resume post-dispatch verification is ready.

#### Scenario: Build candidate AgentRunner run args

- **GIVEN** post-dispatch verification is ready
- **AND** the project has a primary conversation
- **AND** the conversation has a workspace
- **AND** the conversation has a user trigger message
- **AND** a runner agent id is resolved from the conversation
- **WHEN** runner dispatch gate is requested
- **THEN** the service returns `status: "ready"`
- **AND** the response includes candidate `agentId`, `conversationId`, `triggerMessageId`, and override prompt
- **AND** the response sets `executionPolicy` to `checkpoint_restore_runtime_resume_runner_dispatch_gate_only_no_agentrunner_call`
- **AND** no AgentRunner call, BullMQ/native queue enqueue, task/worker lease mutation, project event write, outbox write, or LangGraph execution occurs

#### Scenario: Block gate when runtime inputs are missing

- **GIVEN** post-dispatch verification is ready
- **BUT** the project has no primary conversation, no trigger message, no workspace, or no runner agent id
- **WHEN** runner dispatch gate is requested
- **THEN** the service returns `status: "blocked"`
- **AND** candidate run args are null
- **AND** no AgentRunner call, BullMQ/native queue enqueue, task/worker lease mutation, project event write, outbox write, or LangGraph execution occurs

#### Scenario: Project runner dispatch gate status into graph snapshot

- **GIVEN** all runner dispatch gate inputs are present
- **WHEN** `/agentops/graphs` snapshot is read
- **THEN** graph projection reports runner dispatch gate `ready`
- **AND** otherwise graph projection reports runner dispatch gate `blocked`
