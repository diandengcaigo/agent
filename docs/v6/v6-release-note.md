# AgentHub V6.0 GA Release Note

## Summary

AgentHub V6.0 GA turns the V6 line into a controlled release surface:

- Feature flags are default-off and must be explicitly enabled.
- The V6 landing page exposes release gates and capability status.
- Customer-ready documentation is available through a single V6 docs bundle.
- Planned capabilities stay labeled as planned until their routes, docs, and validation are in place.

## Customer-facing scope

| Capability | Status | Surface |
|---|---|---|
| Agent Network | active | `/v6/agents` |
| Context Fabric | active | `/v6/context` |
| Autonomy Guard | active | `/v6/guard` |
| Replay / Causality | active | `/v6/replay` |
| Workflow 3.0 | active | `/v6/workflows` |
| FinOps 3.0 | active | `/v6/cost` |
| Governance 2.0 | planned | `/v6/governance` |
| GitOps Delivery | planned | `/v6/gitops` |
| Marketplace 3.0 | planned | `/v6/marketplace` |

## Release gates

1. `pnpm lint` passes.
2. `pnpm typecheck` passes.
3. V6 surfaces are visible in the UI.
4. Feature flags are explicit and default-off.
5. Customer-ready documentation exists and is linked from the V6 hub.

## Evidence links

- [`/v6`](/v6)
- [`/v6/docs`](/v6/docs)
- [`docs/v6/v6-customer-ready-pack.md`](./v6-customer-ready-pack.md)
