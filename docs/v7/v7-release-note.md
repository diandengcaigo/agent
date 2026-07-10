# AgentHub V7.0 GA Release Note

## Summary

AgentHub V7.0 GA turns the federation plan into a visible release surface:

- Feature flags are default-off and explicit.
- The V7 control center exposes gates, capability state, and docs.
- Customer-delivery materials are grouped into a dedicated bundle.
- Planned capability pages stay visible so the release boundary is honest.

## Included capability families

- Protocol Hub
- Agent Cards
- Trust Domains
- Federated Mesh
- Sovereign Data
- Trusted Marketplace
- Partner Billing
- Auto Router

## Release gates

1. `pnpm lint` passes.
2. `pnpm typecheck` passes.
3. V7 routes are visible in the UI.
4. Feature flags remain default-off unless explicitly enabled.
5. Customer-ready docs are linked from the V7 docs hub.

## Notes

This release note documents the productized V7 surface, not the full federation backend contract.
