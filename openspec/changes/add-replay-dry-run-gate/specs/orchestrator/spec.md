## ADDED Requirements

### Requirement: Replay dry-run gate

The orchestrator control plane MUST expose a read-only dry-run for ready checkpoint replay execution candidates without resuming checkpoint execution.

#### Scenario: Ready execution candidate produces dry-run

- **GIVEN** a project has a ready replay execution candidate
- **WHEN** an operator reads the replay dry-run
- **THEN** the system returns a ready dry-run with checkpoint id, candidate id, event cursor comparison, simulated impacts, and `executionPolicy = "dry_run_only_no_execution"`
- **AND** the system does not restore checkpoint state, retry nodes, dispatch runners, release leases, mutate queues, update tasks, or write recovery decisions

#### Scenario: Missing or blocked candidate blocks dry-run

- **GIVEN** a project has no ready replay execution candidate
- **WHEN** an operator reads the replay dry-run
- **THEN** the system returns a blocked dry-run with a clear blocked reason
- **AND** no project records or runner state are mutated
