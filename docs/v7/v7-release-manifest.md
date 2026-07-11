# AgentHub V7 Release Manifest

## Purpose

Single source of truth for what counts as the V7 release surface.

## Capability matrix

| Capability | Stage | Feature flag | Surface | Evidence |
|---|---|---|---|---|
| Protocol Hub | pre-rfc | `FEATURE_V7_PROTOCOL_HUB` | `/v7/capabilities/protocol-hub` | Connectivity, version negotiation |
| Agent Cards | alpha.1 | `FEATURE_V7_AGENT_CARDS` | `/v7/capabilities/agent-cards` | Identity, SLA, certification |
| Trust Domains | alpha.2 | `FEATURE_V7_WORKLOAD_IDENTITY` | `/v7/capabilities/trust-domains` | Identity issuance, rotation, revocation |
| Trust Contract | alpha.2 | `FEATURE_V7_TRUST_CONTRACT` | `/v7/capabilities/trust-contract` | Explainability, conflicts, expiry |
| Federated Mesh | beta.1 | `FEATURE_V7_FEDERATED_MESH` | `/v7/capabilities/federated-mesh` | Delegation chain, failover, replay |
| Multi-Cluster | beta.1 | `FEATURE_V7_MULTICLUSTER` | `/v7/capabilities/multi-cluster` | Placement, drift, rollback |
| Global Event Fabric | beta.1 | `FEATURE_V7_GLOBAL_EVENT_FABRIC` | `/v7/capabilities/global-event-fabric` | Streams, consumers, DLQ, replay |
| Sovereign Data | beta.1 | `FEATURE_V7_SOVEREIGN_DATA` | `/v7/capabilities/sovereign-data` | Residency, retention, deletion |
| Protocol Lab | beta.1 | `FEATURE_V7_PROTOCOL_LAB` | `/v7/capabilities/protocol-lab` | Sandbox vectors, internal-only checks |
| Trusted Marketplace | beta.2 | `FEATURE_V7_TRUSTED_MARKETPLACE` | `/v7/capabilities/trusted-marketplace` | Signature, SBOM, certification |
| Partner Billing | beta.2 | `FEATURE_V7_SETTLEMENT` | `/v7/capabilities/settlement` | Usage, invoices, settlement proofs |
| Auto Router | beta.2 | `FEATURE_V7_AUTO_ROUTER` | `/v7/capabilities/auto-router` | Policy, evaluation, override, rollback |

## Release rules

1. A capability does not count as released unless the route, docs, and evidence are present.
2. A planned capability can be visible, but it must remain off by default.
3. Release notes must reference the manifest when the scope changes.
4. Protocol Hub, Agent Cards, Trust Contract, Trust Domains, Federated Mesh, Multi-Cluster, Auto Router, Protocol Lab, Settlement, Global Event Fabric, Trusted Marketplace, and Sovereign Data are runtime-backed and should be validated against the live API plus DB state.

## Closeout tracking

The remaining V7 GA sign-off work is tracked in [`docs/v7/v7-ga-closeout-plan.md`](./v7-ga-closeout-plan.md).
The sealed documentation bundle is tracked in [`docs/v7/v7-customer-ready-artifact-chain.md`](./v7-customer-ready-artifact-chain.md).
The captured package evidence lives in the Downloads archive produced from the deployment-service chain, including the final release archive and support bundle.
The partner onboarding evidence is tracked in [`docs/v7/v7-partner-onboarding-evidence.md`](./v7-partner-onboarding-evidence.md).
The federation runtime hardening note is tracked in [`docs/v7/v7-federation-runtime-hardening.md`](./v7-federation-runtime-hardening.md).
