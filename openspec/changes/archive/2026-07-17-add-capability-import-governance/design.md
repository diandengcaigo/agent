# Design: Capability Import Governance

## Overview

This change adds a shared governance contract over the existing skill import
and industry pack install surfaces.

The implementation should not create a new runtime or a new master entity. It
should instead project a common compatibility verdict over the existing
registries and mutation endpoints.

## Architecture

```text
Capability Import Governance
  -> skill registry import/export
  -> industry pack catalog/install
  -> compatibility matrix builder
  -> permission summary builder
  -> provenance / rollback recorder
  -> org-scoped auth / audit checks
```

### Primary behavior

- The skill registry remains the source of truth for skill bundles.
- The built-in pack registry remains the source of truth for packs.
- A shared compatibility matrix describes whether a bundle can be imported or
  installed for the current org / role.
- Permission summary is shown before any mutation, and mutation is rejected
  when the summary fails.

### Data model

The first slice should reuse existing shapes and add only projection fields
needed for governance review:

- capability family: `skill` or `pack`;
- source id and source version;
- target org / role;
- compatibility result and remediation;
- required permissions and failure reason;
- provenance and rollback references.

### Reuse boundaries

This change should reuse existing surfaces rather than build a second system:

- `agentSkills` registry and skill import/export route;
- `industryPackInstallations` and pack catalog service;
- existing auth and RBAC checks;
- existing audit and evidence storage;
- existing feature flags.

### Boundaries

- No new agent runtime.
- No new pack runtime.
- No marketplace behavior.
- No arbitrary code execution path.
- No replacement for the existing registries.

## Failure handling

- Missing compatibility data fails the import/install with a clear reason.
- Unauthorized access is rejected by the existing auth path.
- External or unsupported capability sources remain hidden or blocked by
  default-off gates.
- Unsupported lifecycle transitions fail fast and stay outside the POC.
