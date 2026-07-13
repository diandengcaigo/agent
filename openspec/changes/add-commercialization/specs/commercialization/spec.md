# Commercialization

## Requirements

### Commercial runtime surface

The system SHALL expose `/v8/commercialization` as the canonical V8 surface for
commercial operations.

The surface SHALL present settlement, cost, and budget state from the existing
runtime.

### Org and project scoping

Commercial records SHALL remain org-scoped and project-aware.

Mutating commercial actions SHALL respect existing authorization and role
checks.

### Evidence and lineage

Commercial operations SHALL retain evidence references that connect the surface
back to the underlying runtime records.

Commercial state changes SHALL remain traceable to the source records and the
operator action that triggered them.

### Controlled mutation

The system SHALL allow controlled creation or update of settlement and budget
records when the runtime permits it.

The system SHALL reject unsupported or unauthorized commercial mutations.

### Reuse and boundaries

The system SHALL reuse the existing billing and settlement surfaces.

The system SHALL NOT introduce a new payment processor, invoicing engine,
marketplace, or separate finance runtime.

The system SHALL NOT backport commercialization logic into V7 maintenance.
