# AgentHub V7.0 GA Release Note

## Summary

AgentHub V7.0 GA turns the federation plan into a visible release surface:

- Feature flags are default-off and explicit.
- The V7 control center exposes gates, capability state, and docs.
- Customer-delivery materials are grouped into a dedicated bundle.
- Partner onboarding evidence is captured alongside trust, billing, and certification views.
- Federation runtime hardening is documented as a dedicated closeout note.
- Protocol Hub, Agent Cards, Trust Contract, Trust Domains, Federated Mesh, Multi-Cluster, Auto Router, Protocol Lab, Settlement, Global Event Fabric, Trusted Marketplace, and Sovereign Data now have real runtime-backed pages and live DB-backed state.
- Remaining capability pages stay visible so the release boundary is honest.

## Included capability families

- Protocol Hub
- Agent Cards
- Trust Domains
- Federated Mesh
- Multi-Cluster
- Auto Router
- Protocol Lab
- Sovereign Data
- Trusted Marketplace
- Partner Billing

## Release gates

1. `pnpm lint` passes.
2. `pnpm typecheck` passes.
3. V7 routes are visible in the UI.
4. Feature flags remain default-off unless explicitly enabled.
5. Customer-ready docs are linked from the V7 docs hub.

## Notes

This release note documents the productized V7 surface, including the runtime-backed federation core, not just the control plane.

For the authoritative capability matrix and release scope, see the V7 Release Manifest at `/v7/docs/release-manifest`.
For the final closeout record and sign-off history, see `/v7/docs/ga-closeout-plan`.
For the sealed documentation bundle, see `/v7/docs/customer-ready-artifact-chain`.
For the partner onboarding evidence, see `/v7/docs/partner-onboarding-evidence`.
For the federation runtime hardening note, see `/v7/docs/federation-runtime-hardening`.
