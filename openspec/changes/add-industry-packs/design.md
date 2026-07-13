# Design: Industry Packs

## Overview

Industry packs are declarative, versioned bundles that compose existing
AgentHub capabilities into a controlled industry-specific setup.

The first POC is intentionally narrow:

- one built-in pack;
- one target organization installation at a time;
- installation, activation, deactivation, and uninstall only;
- no arbitrary code, marketplace, or external import.

## Architecture

```text
Built-in Pack Catalog
  -> manifest validation
  -> checksum validation
  -> compatibility checks
  -> permission review
  -> component conflict checks
  -> installation plan
  -> human confirmation
  -> atomic apply
  -> installation evidence
  -> activation / deactivation
```

### Primary behavior

- The catalog is read-only and ships with trusted built-in packs.
- A pack manifest describes the components, required capabilities, and
  compatibility constraints.
- Installations are org-scoped and versioned.
- Deactivation preserves the installation record and its evidence.
- Uninstall only removes pack-owned objects that have not been independently
  modified or referenced.

### Data model

The first POC can build on the existing project, template, skill, policy, and
approval surfaces. The pack model should capture:

- pack identity and publisher;
- version and checksum;
- component list and required capabilities;
- installation state and evidence;
- lineage from manifest to installed objects.

Recommended component types for the first POC:

- `PROJECT_TEMPLATE`
- `ROLE_TEMPLATE`
- `SKILL_REFERENCE`
- `POLICY_PACK`
- `WORKFLOW_TEMPLATE`
- `APPROVAL_PROFILE`
- `ARTIFACT_TEMPLATE`
- `COMPLIANCE_PROFILE`

### Boundaries

- No marketplace or external import.
- No arbitrary executable code inside a pack.
- No cross-org sharing.
- No silent upgrade.
- No automatic production mutation.

## Failure handling

- Invalid manifests are rejected before install.
- Compatibility or permission failures stop the installation plan.
- Existing user-owned objects are never silently overwritten.
- Uninstall falls back to `DETACHED` or `ARCHIVED` where data must be retained.

## Open questions

- Whether Alpha should add multi-pack composition or remain single-pack.
- Whether later stages should add certification, signing, or external import.
- Whether installed pack evidence should be surfaced in a dedicated release
  record view.
