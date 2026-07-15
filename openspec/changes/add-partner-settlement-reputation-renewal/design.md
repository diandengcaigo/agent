# Design: Partner Settlement, Reputation, and Renewal

## Overview

The WP5 close-loop composes existing WP4 commercial evidence, V8
Commercialization records, and partner lifecycle signals into a governed review
surface.

The first scope should present settlement drafts and reputation / renewal
signals as projections over existing records, not as a new finance runtime.

## Architecture

```text
Commercial Close-Loop Surface
  -> settlement draft projection
  -> reputation / renewal projection
  -> commercial lineage and dispute evidence
  -> org and partner scoping
  -> evidence and review capture
  -> customer / release review
```

### Primary behavior

- Settlement draft records are derived from verified usage, cost, budget, and
  contract evidence.
- Reputation / renewal signals are derived from partner lifecycle evidence and
  commercial history.
- Reviewable changes must respect existing auth and organization boundaries.
- Evidence remains traceable back to the WP4 and V8 source records that
  produced it.

### Data model

The capability should reuse the existing commercial record shapes and add only
the orchestration needed to present them coherently:

- settlement draft records;
- reputation / renewal signals;
- partner lifecycle feedback;
- dispute and adjustment references;
- usage, cost, budget, and commercial lineage references;
- org and partner scope identifiers.

### Reuse boundaries

WP5 should reuse the existing surfaces rather than build a second system:

- WP4 usage metering and cost attribution projections;
- V8 Commercialization records and budget evidence;
- audit and evidence lineage;
- organization identity, RBAC, and RLS;
- partner / federation identity and lifecycle evidence.

### Boundaries

- No new payment processor.
- No bank rails.
- No invoicing engine.
- No tax engine.
- No automatic financial clearing.
- No open marketplace.
- No parallel finance runtime.
- No separate settlement or reputation runtime.

## Failure handling

- Invalid or unauthorized review actions fail fast.
- Org or partner scope mismatch blocks the action.
- Missing commercial evidence is surfaced as a gap, not silently created.
- Unsupported commercial workflows stay out of the first POC.

