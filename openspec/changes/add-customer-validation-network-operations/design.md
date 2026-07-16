# Design: Customer Validation and Network Operations

## Overview

The WP6 capability composes existing WP1-WP5 evidence into a governed
customer-validation and network-operations review surface.

The first scope should present validation evidence and network operations
summaries as projections over existing records, not as a new runtime.

## Architecture

```text
Customer Validation Surface
  -> partner onboarding feedback projection
  -> capability adoption feedback projection
  -> execution evidence review
  -> cost / usage feedback loop
  -> renewal signal collection
  -> network operations summary
  -> org / partner scoping
  -> evidence and review capture
```

### Primary behavior

- Partner onboarding feedback is derived from directory, trust, and lifecycle
  evidence.
- Capability adoption feedback is derived from supply-chain and execution
  evidence.
- Execution evidence and cost / usage feedback are derived from the frozen
  WP3-WP5 chain.
- Renewal signals are derived from partner lifecycle evidence and commercial
  history.
- Reviewable changes must respect existing auth and organization boundaries.

### Data model

The capability should reuse the existing evidence record shapes and add only
the orchestration needed to present them coherently:

- partner onboarding feedback records;
- capability adoption feedback records;
- execution evidence review references;
- cost / usage feedback references;
- renewal signal records;
- network operations summaries;
- org and partner scope identifiers.

### Reuse boundaries

WP6 should reuse the existing surfaces rather than build a second system:

- WP1 partner and capability directory evidence;
- WP2 supply-chain and provenance evidence;
- WP3 execution and evidence exchange;
- WP4 usage metering and cost attribution;
- WP5 settlement, reputation, renewal, and lifecycle feedback;
- audit and evidence lineage;
- organization identity, RBAC, and RLS;
- validation and implementation ledgers.

### Boundaries

- No new marketplace.
- No new payment processor.
- No bank rails.
- No invoicing engine.
- No tax engine.
- No automatic financial clearing.
- No parallel validation runtime.
- No separate network operations runtime.

## Failure handling

- Invalid or unauthorized validation actions fail fast.
- Org or partner scope mismatch blocks the action.
- Missing evidence is surfaced as a gap, not silently created.
- Unsupported customer-ops workflows stay out of the first OpenSpec.

