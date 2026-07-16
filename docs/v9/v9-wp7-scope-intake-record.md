# AgentHub V9 WP7 Scope Intake Record

## Scope intake status

| Field | Value |
|---|---|
| WP | WP7 — RC / GA Hardening |
| Scope Intake | COMPLETE |
| Reuse Audit | COMPLETE |
| RC / GA Release Gate Freeze | COMPLETE |
| OpenSpec Change | NOT CREATED |
| OpenSpec Status | NOT CREATED |
| OpenSpec Validation | NOT STARTED |
| Implementation Readiness | NOT STARTED |
| Target Stage | RC / GA HARDENING |
| Implementation | NOT STARTED |
| Feature Branch | NOT CREATED |
| RC / GA Execution | NOT STARTED |
| develop/v9 | UPDATED AND PUSHED |
| Branch Head | `a095af2c` |
| Scope Intake Baseline Snapshot | `a095af2c` |

## Scope statement

WP7 defines the governed RC / GA hardening lane for V9.

It freezes the release candidate, preserves a deterministic validation order,
seals release evidence, and governs immutable tag creation for the V9 release
path.

It reuses the existing V8 release record, RC observation record, GA closeout
plan, signed package archive, ABI guard scripts, deterministic validation
commands, and existing release evidence surfaces as the source of truth.

It does not create a new product runtime, a new release runtime, a parallel
archive system, or any new V9 feature surface.

## Existing capability inventory

- V8 release record and final release summary.
- V8 RC observation record.
- V8 GA closeout plan.
- V8 signed package archive.
- ABI guard scripts for Node and Electron preparation.
- Deterministic release validation commands and build / Playwright gates.
- Release notes, manifest, and archive lineage documents.
- Audit / evidence lineage for release sign-off.
- Repository-level git tag and commit history.

## Existing dependency inventory

- Existing release-gate commands and scripts.
- Existing validation suites for regression and smoke proof.
- Existing release documentation and archive records.
- Existing Node / Electron ABI preparation workflow.
- Existing audit, evidence, and repository history conventions.

## Reuse decision matrix

| Requirement | Existing AgentHub Capability | Candidate Open-source Project | Selected Approach | Why Reuse Is Sufficient | Required Adapter | License | Maintenance Activity | Security Risk | ABI / Electron Compatibility | Rejected Custom Implementation |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Deterministic release gate order | `pnpm sqlite:ensure:node`, `pnpm sqlite:ensure:electron`, `pnpm build`, Playwright validation, `pnpm gate:v8:rc` | None | Reuse existing scripts and gate sequencing | The repository already encodes the release order and ABI preparation commands | Release-gate doc / ledger adapter | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | Ad hoc release orchestration |
| Release evidence sealing | V8 release record, RC observation record, GA closeout plan, signed package archive | None | Reuse existing release evidence docs | The existing release docs already capture the signed evidence chain | Closeout evidence linker | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | Parallel release archive system |
| Tag governance and immutability | Git tag history, release manifest, final release summary | None | Reuse git tags and documented release policy | Release immutability is a repo governance rule, not a product feature | Tag governance note | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | Mutable tag workflow |
| ABI preparation and verification | Node / Electron ABI guard scripts | None | Reuse existing ABI scripts | The scripts already make the release order deterministic | ABI gate note | Existing repo dependency | Existing maintenance lane | Medium | Already within shipped stack | Manual rebuild guessing |
| Regression and smoke evidence | Existing unit, build, and Playwright suites | None | Reuse existing validation suites | The current test harness already supports the release evidence chain | Release validation matrix | Existing repo dependency | Existing maintenance lane | Low | Already within shipped stack | New release-only smoke harness |

## Build vs Reuse decision

- Default to the existing release evidence, ABI guards, and validation suites
  whenever they already provide the required proof.
- Add a dependency only if the current repository cannot express the release
  control requirement with a small adapter.
- Keep WP7 focused on release control, evidence sealing, and immutable tag
  governance.

## License and supply-chain review

Any new dependency considered for WP7 must record:

- license compatibility with the AgentHub repository;
- maintenance activity and upstream health;
- Node / Electron / build / Playwright compatibility;
- security review notes;
- the adapter boundary that keeps the dependency out of the source of truth.

## Dependency maintenance risk

- `pnpm gate:v8:rc` and the ABI scripts are internal release controls and must
  remain deterministic.
- Any added external dependency for WP7 should remain optional and should not
  become the release source of truth.

## Rejected alternatives

- A new release runtime.
- A parallel archive system.
- A mutable tag workflow.
- A new product feature surface.
- A new billing, settlement, or network capability.
- A new ABI management service.

## Minimal custom code boundary

WP7 may custom-build only:

- release gate documentation and ledger updates;
- release evidence joins and summaries;
- immutable tag governance notes;
- targeted release validation tests if a gap is identified.

WP7 must not custom-build:

- a new release runtime;
- a new archive system;
- a new ABI management service;
- a new product feature runtime;
- a new billing, settlement, or network operation surface;
- a new tag mutation flow.

## In scope

- Deterministic release gate sequencing.
- Node / Electron ABI preparation order.
- Release record sealing.
- Signed package archive lineage.
- Immutable tag governance.
- RC observation and GA readiness evidence.

## Out of scope

- New V9 product features.
- New runtime creation.
- Billing, settlement, or network operations expansion.
- Payment, bank, invoice, or tax systems.
- Archive bypasses or tag mutation.
- Any RC / GA execution before the gate freeze is complete.

## OpenSpec classification

The WP7 intake OpenSpec would be classified as:

- scope-only;
- release-control;
- repo-scoped;
- immutable-tag-governed;
- no-new-runtime;
- no-release-bypass.

## Validation summary

- The WP7 scope statement is aligned with the V9 RC / GA hardening lane.
- The release-control boundary does not drift toward new product features or
  release bypasses.
- Existing V8 release evidence surfaces and ABI guard scripts are identified as
  the source of truth.
- Reuse-first policy is documented in the scope record.
- The WP7 reuse audit is complete and the RC / GA freeze is now the next
  permitted governance gate.
- The WP7 RC / GA release gate freeze is complete and the next permitted gate
  is OpenSpec creation only after the frozen sequence is recorded.

## Closure evidence

This record is closed when the following exist:

- the WP7 scope intake record and reuse decision matrix;
- the WP7 RC / GA release gate freeze;
- the WP7 OpenSpec proposal, design, tasks, and spec;
- the WP7 validation record;
- the WP7 implementation readiness review;
- the WP7 feature branch, once implementation authorization is granted.
