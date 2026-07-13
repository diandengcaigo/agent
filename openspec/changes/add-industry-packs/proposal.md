# Proposal: Industry Packs

## Problem

AgentHub already has reusable project templates, skill references, policy
packs, approval gates, and compliance checks, but those capabilities are still
operated as separate surfaces.

That makes it hard to package a coherent industry-specific setup with a clear
install, activation, and rollback boundary:

- there is no versioned pack manifest for a full industry bundle;
- the system does not yet model installable pack provenance and lineage as a
  first-class capability;
- it is easy to confuse a trusted built-in pack with a marketplace or
  third-party code distribution mechanism.

## Goal

Create a first-class V8 capability for industry packs that are versioned,
installable, activatable, and reversible.

This scope intake is provisional: the objective is derived during WP9 intake and
the implementation should stay aligned with the confirmed branch boundary and
the built-in pack-first direction.

The first POC should focus on:

- a single trusted built-in pack;
- manifest validation and compatibility checks;
- install, activate, deactivate, and uninstall flows;
- version, checksum, and source tracking;
- org-safe access to the pack catalog and installations.

## Target state

- Built-in packs are the only pack source in the first POC.
- A pack can be validated before installation.
- Installation is atomic and reversible.
- Pack provenance and component lineage are stored with the installation.
- No marketplace, external import, or arbitrary code execution is introduced.

## Dependencies

- existing project templates and project creation flow;
- existing role / approval / policy surfaces;
- existing skill references and prompt-rendering paths;
- existing compliance and audit evidence;
- existing organization / RBAC boundaries;
- existing artifact and workspace surfaces.

## POC core loop

1. Open the industry pack surface.
2. Inspect the available built-in pack and its components.
3. Validate the pack against the target organization.
4. Install the pack with explicit human confirmation.
5. Activate the pack and create a project from its template.
6. Track the pack version, source, and lineage.
7. Deactivate or uninstall the pack and restore the prior state.

## Non-goals

- external marketplace support;
- third-party pack execution;
- paid packs or certification exchange flows;
- cross-organization pack sharing;
- silent upgrades or auto-install;
- automatic production project mutation;
- V7 backport work.
