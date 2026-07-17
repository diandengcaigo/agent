# Design: Capability Trust Metadata

## Overview

Capability trust metadata should be a thin projection layer over the existing
directory and supply-chain surfaces.

The surface should answer the operator's trust questions without turning the
projection into a control plane:

- who published or issued the capability;
- which digest identifies the source version;
- how that version was verified;
- whether the version is revoked;
- which evidence and version refs explain the chain.

## Architecture

```text
Capability Source Records
  -> trust metadata derivation
  -> capability projection entries
  -> read-only detail panels
  -> org-scoped trust review
```

### Primary behavior

- Publisher and issuer remain separate concepts.
- Digest, verification, revocation, evidence, and version-chain data are
  projected, not authored, by the V9 surface.
- The projection uses existing V8 skill and industry pack records plus the
  federation / trusted-marketplace conventions already present in the repo.
- The detail view stays read-only and does not expose any new mutation path.

### Data model

The capability projection should expose a compact trust bundle containing:

- `publisher`
- `issuer`
- `artifactDigest`
- `verificationStatus`
- `revocationStatus`
- `evidenceRefs`
- `versionTrustChain`

Where a source does not have a native value, the projection may derive a stable
read-only explanation from the current registry record, but it must not invent a
mutable source of truth.

### Reuse boundaries

The new projection should reuse:

- V9 directory and supply-chain views as the user-facing shell;
- V8 skill registry and V8 industry pack registry as the capability sources;
- V8 federation trust / evidence records where partner trust context is needed;
- trusted marketplace conventions for digest and revocation language;
- existing org, RBAC, audit, and feature-flag boundaries.

### Boundaries

- No new runtime.
- No capability marketplace.
- No signing service.
- No publish / install / invoke mutation flow.
- No replacement of existing source registries.

## Failure handling

- Missing metadata should render as `not declared` rather than blocking the
  page.
- Revoked or unverifiable records should remain visible as controlled warnings.
- Invalid or incomplete source refs should be surfaced as projection gaps.
- Unauthorized access should continue to be rejected by the existing auth path.
