# Checkpoint Resume Decision Schema Gate Design

## First Principles

Before a state mutation can be implemented, the durable log must be able to represent the mutation. This slice adds the `checkpoint_resume` action to the recovery decision type boundary and exposes a read-only gate proving that the adapter has a place to record future decisions.

## Boundary

The gate is ready when:

- `CheckpointResumeAdapterSpike.status = "ready"`.
- The recovery decision action set includes `checkpoint_resume`.
- The adapter spike has a resume approval id, expected approval version, and checkpoint id.

The gate remains non-mutating. It does not insert a `project_recovery_decisions` row.

## Reuse

Reuse existing `project_recovery_decisions` as the future durable decision table and keep the AgentHub-specific code limited to action typing, validation, UI projection, and OpenSpec contract.

## Future Work

The next gated slice may add a dry-run execution record or a mutating adapter that writes `checkpoint_resume`, marks the approval executed, and appends audit evidence with strict expected-version checks.
