# Spec: simulation

## Requirements

### Requirement: read-only simulation snapshots

The system MUST capture project snapshots for simulation without mutating live project state.

### Requirement: deterministic simulation

The system MUST produce deterministic results for the same snapshot, seed, and scenario inputs.

### Requirement: baseline comparison

The system MUST compare simulated metrics against the captured baseline and surface the deltas.

### Requirement: lineage

The system MUST record the snapshot source, scenario version, engine version, input hash, and result hash.

### Requirement: isolation

The system MUST enforce organization isolation before exposing simulation results.

