# Persistence

## Purpose

Defines SQLite/Drizzle physical schema and key storage. Detailed schema notes live in `specs/08-db-schema.md`.

## Requirements

### Requirement: Database schema SHALL map domain entities

The SQLite schema MUST persist agents, conversations, messages, artifacts, workspaces, attachments, agent runs, context summaries, and app settings.

#### Scenario: New conversation is created
- **WHEN** a conversation is inserted
- **THEN** a workspace row is created or associated
- **AND** messages and runs can reference the conversation id.

### Requirement: JSON columns SHALL store typed unions

JSON columns such as `messages.parts`, `artifacts.content`, and usage payloads MUST correspond to TypeScript union types in shared code.

#### Scenario: Message parts are loaded
- **WHEN** the UI fetches messages
- **THEN** each part can be rendered by its discriminant without ad hoc parsing.

### Requirement: API keys SHALL follow defined precedence

Runtime keys MUST resolve in this order: per-agent key, app settings key, environment key, and provider-specific SDK fallback where documented.

#### Scenario: Agent has a custom key
- **WHEN** `agents.api_key` is non-empty
- **THEN** AgentRunner uses it instead of app settings or environment variables.

### Requirement: Base URLs SHALL be adapter-specific

`agents.api_base_url` MUST be interpreted according to adapter protocol: Anthropic-compatible for Claude Code and Codex/Responses-compatible for Codex.

#### Scenario: Codex base URL is set
- **WHEN** a Codex agent has `api_base_url`
- **THEN** it is passed to Codex SDK as `baseUrl`
- **AND** it must not be sourced from global CC Switch config.

### Requirement: App settings SHALL remain local single-user storage

Global API settings MUST be stored in the single-row `app_settings` table and SHALL not introduce OS keychain dependencies in the current local single-user model.

#### Scenario: User saves OpenAI key in settings
- **WHEN** the settings API receives the key
- **THEN** it normalizes empty strings to null
- **AND** stores the value in SQLite.

#### Scenario: User saves external deployment publishing settings
- **WHEN** the settings API receives `deployment_publish_enabled`, `deployment_publish_dir`, or `deployment_public_base_url`
- **THEN** it normalizes empty strings to null
- **AND** stores the values in the single `app_settings` row.

### Requirement: Multi-agent dispatch state SHALL be persisted

AgentHub MUST persist dispatch task current state, append-only task events, and pending handoff approvals in SQLite.

#### Scenario: Pending handoff is approved
- **WHEN** a pending handoff is approved
- **THEN** AgentHub updates the pending handoff row, creates the downstream dispatch task, stores `handoff_approved` and `handoff_dispatched` events, and records `dispatchedTaskId` in one transaction.

#### Scenario: Duplicate approval request arrives
- **WHEN** the same pending handoff approval is submitted twice
- **THEN** AgentHub uses `version` plus server-generated `dispatchKey` and `dispatchedTaskId` to avoid creating duplicate downstream tasks.

### Requirement: Tool invocation ledgers SHALL be persisted

AgentHub MUST persist every tool invocation with project, conversation, run, and agent linkage, plus input hash, output hash, approval linkage, receipt, and error payloads.

#### Scenario: A tool call succeeds
- **WHEN** a tool execution completes successfully
- **THEN** AgentHub stores the invocation row with `status="complete"`
- **AND** the output hash and receipt remain queryable for audit.

#### Scenario: A tool call fails
- **WHEN** a tool handler throws or returns an error result
- **THEN** AgentHub stores the invocation row with `status="failed"` or `status="aborted"`
- **AND** the error payload remains available for audit replay.

### Requirement: Project events SHALL be replayable

Project-scoped events MUST be stored append-only with a monotonic ordinal and MUST support replay queries that continue from a given `after` ordinal.

#### Scenario: UI reconnects after a refresh
- **WHEN** the project audit surface requests events after the last seen ordinal
- **THEN** the API returns only later rows
- **AND** the client can rebuild the project timeline from a snapshot plus incremental replay.

### Requirement: Project events SHALL write to an outbox

Every appended project event MUST also create a durable outbox row so downstream consumers can resume delivery after a crash.

#### Scenario: Event is persisted
- **WHEN** `appendProjectEvent` stores a new project event
- **THEN** it also writes a pending outbox row in the same transaction
- **AND** the outbox row keeps the event ordinal and payload available for recovery.

### Requirement: Recovery checkpoints and decisions SHALL be persisted

Recovery actions MUST store checkpoint snapshots and recovery decision history in SQLite so operators can resume after refresh or restart.

#### Scenario: Operator creates a checkpoint
- **WHEN** the recovery center captures a new checkpoint
- **THEN** AgentHub stores a checkpoint row with the current project snapshot
- **AND** it stores a matching recovery decision row with the operator metadata and payload.

#### Scenario: Operator requeues failed work
- **WHEN** the recovery center releases expired leases or requeues failed tasks
- **THEN** AgentHub updates the task rows in the same transaction
- **AND** it appends a recovery decision record with the applied action and affected ids.

### Requirement: Artifact provenance and release manifests SHALL be persisted

AgentHub MUST persist artifact provenance rows and project release manifests so artifact history and frozen snapshots survive refresh and restart.

#### Scenario: Agent writes a versioned artifact
- **WHEN** `write_artifact` or a user edit creates a new artifact row
- **THEN** AgentHub stores a provenance row that references the artifact and available runtime linkage.

#### Scenario: Operator freezes a manifest
- **WHEN** a project release manifest is created
- **THEN** AgentHub stores the current artifact snapshot and provenance summary in SQLite
- **AND** it can be listed later by project id.
