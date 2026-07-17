# Design: Capability Import Governance UI

## Overview

This change turns the governance contract into a visible operator workflow.

It should keep the existing shell and reuse the current v8 surfaces rather than
introducing a new capability page family.

## Architecture

```text
Capability Import Governance UI
  -> management skill import editor
  -> v8 skills capability surface
  -> v8 industry pack detail/actions surface
  -> preflight visualization cards
  -> blocked-state copy and affordances
  -> provenance / rollback / sourceRefs display
```

### Primary behavior

- The skill import form shows a preflight summary before the mutation request.
- The pack detail page and action panel show the same compatibility matrix
  language.
- Permission failures are shown as blocked states with explicit role or access
  reasons.
- External-source state is visibly default-off and not hidden behind generic
  errors.

### UI model

The UI should render the following data groupings:

- capability family;
- source id and version;
- target org and role;
- compatibility status and check rows;
- permission summary and blocked reason;
- provenance reference, rollback reference, and sourceRefs;
- external-source state and gate copy.

### Reuse boundaries

This change should reuse the current surfaces and component system:

- management page import/export controls;
- v8 skills capability page;
- v8 industry pack page and action panel;
- existing badge/card/panel primitives;
- existing response contracts from the governance backend.

### Boundaries

- No trust-signature UI.
- No marketplace UI.
- No new registry editor.
- No replacement for the current management console.

## Failure handling

- When the backend returns a blocked or failed preflight, the UI keeps the
  reason visible.
- When external sources are disabled, the UI explains that the gate is
  default-off.
- When the feature flag is off, the surface stays consistent with the existing
  controlled-preview pattern.
