# Design: Federated Capability Supply Chain

## Overview

The capability supply chain is a projection-first V9 surface that unifies skill
and industry pack source data into one reviewable flow.

The first implementation slice should compose existing registry records rather
than rebuild publishing or install machinery.

## Architecture

```text
Federated Capability Supply Chain Surface
  -> partner submission projection
  -> skill registry projection
  -> industry pack registry projection
  -> provenance / lineage projection
  -> org-scoped eligibility checks
  -> trust and approval summary
```

### Primary behavior

- The underlying skill and pack registries remain the source of truth.
- The V9 surface presents a combined supply-chain view across both registries.
- Partner trust, org ownership, and lifecycle state are projected from existing
  federation and audit surfaces.
- Mutating actions, if any, must stay within existing authorization and audit
  boundaries.

### Data model

The first POC should reuse the existing skill and pack shapes and add only the
projection fields needed for supply-chain review:

- partner identity reference;
- source type and source identifier;
- source version and source organization;
- lifecycle state and approval status;
- provenance and signature metadata;
- install and invoke eligibility projections;
- lineage and audit references.

### Reuse boundaries

The supply-chain surface should reuse existing surfaces rather than build a
second system:

- WP1 directory projection for partner and org context;
- V8 skill registry for source skill state;
- V8 industry pack registry for source pack state;
- federation trust and identity surfaces;
- existing auth, audit, and evidence controls;
- existing feature flags.

### Boundaries

- No new skill runtime.
- No new industry pack runtime.
- No installation runtime.
- No approval runtime.
- No artifact runtime.
- No marketplace behavior.
- No arbitrary code distribution.

## Failure handling

- Missing or invalid source references are shown as incomplete provenance.
- Suspended or revoked upstream records remain visible only as controlled
  warnings or blocked states.
- Unauthorized access is rejected by the existing authorization path.
- Unsupported lifecycle changes fail fast and remain outside the POC.
