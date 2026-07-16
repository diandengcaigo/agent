# Design: V9 RC / GA hardening

## Overview

V9 RC / GA hardening is the release-control lane for freezing the candidate,
running deterministic gates, sealing release evidence, and creating the final
immutable GA tag.

The first slice should compose existing release documentation, ABI guard
scripts, and validation suites rather than introduce a second release system.

## Architecture

```text
Release candidate
  -> Node ABI prepare
  -> typecheck / lint / unit / integration
  -> Electron ABI prepare
  -> build
  -> Playwright / Electron-side validation
  -> production audit / diff / workspace checks
  -> upgrade / rollback rehearsal
  -> customer-equivalent smoke
  -> release record sealing
  -> signed archive generation
  -> RC observation review
  -> GA readiness review
  -> GA sign-off
  -> immutable tag creation
```

### Primary behavior

- The gate order is deterministic and documented.
- Node-side validation runs before Electron-side validation.
- Release evidence remains repo-scoped and sealed in documentation.
- RC observation facts are recorded before GA sign-off.
- Final release tagging happens only after readiness is approved.

### Reuse boundaries

V9 RC / GA hardening should reuse the existing release evidence surfaces rather
than build parallel release machinery:

- `docs/v8/v8-release-record.md` for release record lineage;
- `docs/v8/v8-rc-observation-record.md` for RC observation facts;
- `docs/v8/v8-ga-closeout-plan.md` for closeout readiness;
- `docs/v8/v8-signed-package-archive.md` for archive sealing;
- existing ABI guard scripts for Node and Electron module preparation;
- existing V9 validation suites for regression and smoke proof.

### Boundaries

- No new product runtime.
- No new billing, federation, or workspace capability.
- No parallel release archive system.
- No hidden bypass for failing gates.
- No tag movement after publication.
- No V7 backport.

## Failure handling

- ABI mismatches fail the gate until the correct runtime is prepared.
- Missing upgrade / rollback evidence blocks readiness approval.
- Missing customer-equivalent smoke evidence blocks GA sign-off.
- Tag immutability violations are treated as release governance failures.
