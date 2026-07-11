# AgentHub V7 GA Closeout Plan

## Purpose

This document tracks the final V7 GA closeout work after the runtime surfaces are in place.
It is intentionally conservative: it describes what is complete, what still needs sealing, and
what evidence should exist before the release record is finalized.

## Current baseline

| Area | State | Evidence |
|---|---|---|
| V7 capability runtime | complete | 12/12 runtime-backed capability pages are present |
| Runtime validation | complete | `pnpm typecheck`, runtime route tests, and browser checks pass |
| Release record | final | [`docs/v7/v7-release-record.md`](./v7-release-record.md) |
| Customer-ready docs bundle | sealed | [`docs/v7/v7-customer-ready-artifact-chain.md`](./v7-customer-ready-artifact-chain.md) |
| Worktree | accepted | remaining noise is outside the V7 closeout package |
| kw-state | implement | the workflow is still in the implementation phase |

## Closeout goals

1. Keep the release record honest and only mark it final when evidence is sealed.
2. Keep the customer-ready docs bundle linked from the V7 docs hub.
3. Capture partner onboarding evidence for federation and billing scenarios.
4. Keep the final audit trail reproducible from repo evidence.

## Open items

| Item | Why it matters | Current status |
|---|---|---|
| Customer-ready artifact chain | The customer-facing document bundle needs to be sealed and linked. | done |
| Upgrade / rollback rehearsal | GA needs a verified path for forward and backward movement. | done |
| Desktop / container package evidence | The binary/package chain now has captured source/container outputs. | done |
| Helm packaging boundary | The V7 Helm chart scaffold and gate/deploy endpoints now exist. | done |
| Partner onboarding evidence | Federation, trust domains, and billing have a traceable partner flow. | done |
| Federation runtime hardening | Cross-domain identity, events, data, and routing are now reviewed in a dedicated hardening note. | done |

## Task board

| Task | Owner | Status | Notes |
|---|---|---|---|
| CR-1 | Docs + release owner | done | Build and seal the customer-ready documentation chain. |
| CR-2 | QA / release owner | done | Record the feature-flag upgrade/rollback rehearsal. |
| CR-3 | Build / packaging owner | done | Produce the desktop/container package artifact chain and archive the outputs. |
| CR-4 | Partner enablement owner | done | Capture partner onboarding evidence for trust and billing. |
| CR-5 | Platform owner | done | Finish federation runtime hardening and close residual risk. |

## Suggested execution order

1. Freeze scope and keep the worktree noise outside the release package.
2. Keep the release record linked to the live verification evidence.
3. Keep the sealed documentation chain linked from the docs hub.
4. Keep the runtime package evidence and release sign-off aligned.
5. Run the final audit pass and then tag the release.

## Final audit checklist

- `pnpm lint`
- `pnpm typecheck`
- Runtime route checks for the V7 federation surfaces
- Browser-level checks for `/v7`, `/v7/docs`, and the capability routes
- Docs review for the release record, manifest, upgrade guide, security guide, and onboarding kit

## Exit criteria

The closeout is complete when:

- the release record is final,
- the customer-ready documentation bundle is sealed,
- the partner evidence is documented,
- the federation runtime hardening is documented,
- the remaining runtime package artifacts are captured,
- and the worktree noise has been explicitly accepted outside the V7 closeout package.

## Related docs

- [`docs/v7/v7-release-note.md`](./v7-release-note.md)
- [`docs/v7/v7-release-record.md`](./v7-release-record.md)
- [`docs/v7/v7-customer-ready-pack.md`](./v7-customer-ready-pack.md)
- [`docs/v7/v7-release-manifest.md`](./v7-release-manifest.md)
- [`docs/v7/v7-federation-runtime-hardening.md`](./v7-federation-runtime-hardening.md)
