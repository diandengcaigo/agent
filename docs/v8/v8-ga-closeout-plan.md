# AgentHub V8 GA Closeout Plan

## Purpose

This document tracks the closeout work that must happen between discovery and V8 GA.

## Current baseline

| Area | State | Evidence |
|---|---|---|
| V8 discovery docs | complete | `docs/v8/v8-product-vision-draft.md`, `docs/v8/v8-evidence-gate.md`, `docs/v8/v8-poc-backlog.md` |
| V8 Sprint 0 plan | reference | `docs/v8/v8-poc-sprint-0-plan.md` |
| V8 Sprint 1 plan | reference | `docs/v8/v8-poc-sprint-1-plan.md` |
| V8 control center | in progress | `/v8` |
| V8 docs hub | in progress | `/v8/docs` |
| Release record | final / released | `docs/v8/v8-release-record.md` |
| Sprint 0 results | pass | `docs/v8/v8-poc-sprint-0-results.md` |
| Sprint 1 results | pass | `docs/v8/v8-poc-sprint-1-results.md` |
| Federation hardening | linked | `docs/v8/v8-federation-runtime-hardening.md` |

## Stage record

| Stage | Entry condition | Exit condition |
|---|---|---|
| Discovery | Product vision, evidence gate, backlog visible | POC plans are written and linked. |
| POC Sprint 0 | High-risk hypotheses are executable | Historical keep / kill / defer outcomes are recorded. |
| POC Sprint 1 | Sprint 0 evidence is sealed | Runtime spine is connected and frozen. |
| Alpha | Architecture freeze approved | Customer-facing runtime surfaces are ready. |
| Beta | Alpha evidence is sealed | Pilot customers can use the runtime safely. |
| RC | Beta evidence is sealed | Customer-ready pack and closeout are complete. |
| GA | RC evidence is sealed | Final sign-off is issued. |

## Customer delivery path

1. Seal Sprint 0 and Sprint 1 evidence in the release record.
2. Build the customer-ready pack from the sealed evidence chain.
3. Rehearse upgrade and rollback against the frozen release candidate.
4. Attach partner onboarding evidence and federation hardening proof.
5. Confirm the release record is final.
6. Archive the signed package and publish its references.
7. Create and push the `v8.0.0` tag, then publish the signed archive references and post-tag addendum.

## Closeout goals

1. Turn discovery into a repeatable POC execution loop.
2. Keep V7 maintenance protected while V8 is built.
3. Gather customer evidence before expanding scope.
4. Record Sprint 0 and Sprint 1 as executable stage records.
5. Only mark GA after customer-ready evidence is sealed.

## Exit criteria

- V8 POC Sprint 0 completed.
- V8 POC Sprint 1 completed.
- Keep / kill decisions recorded.
- At least one runtime-backed V8 surface is live.
- Customer-ready docs bundle is sealed.
- Partner and support evidence are documented.
- The release record is signed.
- The customer delivery path can be followed from record to archive.
- The `v8.0.0` tag and signed package archive are both published.

## Related docs

- [`docs/v8/v8-release-record.md`](./v8-release-record.md)
- [`docs/v8/v8-release-manifest.md`](./v8-release-manifest.md)
- [`docs/v8/v8-customer-ready-pack.md`](./v8-customer-ready-pack.md)
