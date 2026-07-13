# Design: Enterprise Digital Twin

## Architecture

The first POC reuses the live project workspace as its read-only source of truth.
The simulation layer captures a snapshot, applies scenario variables to the clone, runs a deterministic engine, and stores the results with lineage.

## Core objects

- `SimulationScenario`
- `SimulationSnapshot`
- `SimulationVariable`
- `SimulationRun`
- `SimulationResult`
- `SimulationLineage`

## Execution model

1. Capture the project snapshot.
2. Clone it into an immutable simulation view.
3. Apply scenario variables to the clone only.
4. Run deterministic calculation with a fixed seed.
5. Compare simulated output to the baseline.
6. Persist lineage, evidence refs, and audit entries.

## UI and API

- UI route: `/v8/simulation`
- API routes under `/api/v8/simulations`
- Feature flags remain default off.

## Risks

- Snapshot drift if the simulation layer reads mutable live state after capture.
- Permission bypass if organization filtering is not applied before results are returned.
- Build instability if native modules need rebuild during validation.

