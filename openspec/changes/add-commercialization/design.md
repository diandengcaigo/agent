# Design: Commercialization

## Overview

Commercialization is the runtime lane for settlement, cost, and budget evidence.
The first scope should compose existing runtime records into a clear operator
surface instead of reimplementing finance infrastructure.

## Architecture

```text
Commercialization Surface
  -> settlement query / mutation
  -> cost query
  -> budget query / mutation
  -> org and project scoping
  -> evidence and lineage capture
  -> customer / release review
```

### Primary behavior

- Settlement, cost, and budget records remain stored in the existing runtime
  services.
- The commercialization surface provides a single place to review and manage
  those records.
- Mutating actions require explicit operator intent and respect existing auth
  and organization boundaries.
- Evidence remains traceable back to the runtime sources that produced it.

### Data model

The capability should reuse the existing commercial record shapes and add only
the orchestration needed to present them coherently:

- settlement records;
- cost records;
- budget records;
- evidence and lineage references;
- org and project scope identifiers.

### Reuse boundaries

Commercialization should reuse the existing surfaces rather than build a second
system:

- WP1 workforce catalog for operator context;
- WP2 portfolio and project traceability for commercial scope;
- WP6 compliance for release readiness and evidence checks;
- WP7 workspace for project-centric review;
- WP8 skills for operator guidance and actions;
- WP9 industry pack runtime for packaging and controlled distribution;
- existing billing and settlement APIs.

### Boundaries

- No new payment processor.
- No invoicing engine.
- No solution-pack marketplace.
- No parallel finance runtime.
- No uncontrolled automation of financial changes.
- The current plan does not require named industry solution packs; that
  packaging remains a separate future scope if introduced later.
- No V7 backport.

## Failure handling

- Invalid or unauthorized mutations fail fast.
- Org or project scope mismatch blocks the action.
- Missing commercial evidence is surfaced as a gap, not silently created.
- Unsupported commercial workflows stay out of the first POC.
