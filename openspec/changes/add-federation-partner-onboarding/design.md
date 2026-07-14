# Design: Federation and partner onboarding

## Overview

Federation and partner onboarding is the runtime lane for validating trusted
partner evidence and sealing runtime boundaries before a partner is activated.
The first scope should compose existing trust, compliance, workspace, and
commercial evidence rather than building a second federation system.

## Architecture

```text
Federation Surface
  -> partner candidate inspection
  -> trust evidence review
  -> runtime boundary validation
  -> onboarding confirmation
  -> evidence and lineage capture
  -> revocation / suspension handling
```

### Primary behavior

- Partner evidence remains org-scoped and auditable.
- The onboarding surface presents trust checks and runtime boundary checks
  before activation.
- Mutating actions require explicit human confirmation.
- Evidence stays traceable back to the runtime sources that produced it.

### Data model

The capability should reuse the existing runtime record shapes and add only the
orchestration needed to present them coherently:

- partner candidate records;
- trust evidence references;
- runtime boundary records;
- onboarding status;
- revocation or suspension records;
- org scope identifiers.

### Reuse boundaries

Federation and partner onboarding should reuse the existing surfaces rather than
build a second system:

- WP6 compliance for release readiness and evidence checks;
- WP7 workspace for operator review and actions;
- WP9 industry pack runtime for packaged partner capabilities;
- WP10 commercialization for runtime evidence and commercial boundary context;
- existing identity, auth, and RBAC surfaces.

### Boundaries

- No partner marketplace.
- No automatic federation.
- No cross-organization sharing.
- No new identity provider runtime.
- No partner billing product.
- No V7 backport.

## Failure handling

- Invalid or unauthorized onboarding fails fast.
- Org or runtime boundary mismatch blocks the action.
- Missing trust evidence is surfaced as a gap, not silently created.
- Unsupported partner workflows stay out of the first POC.
