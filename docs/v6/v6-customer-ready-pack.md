# AgentHub V6 Customer-Ready Pack

## Purpose

This document defines the minimum customer-facing package for AgentHub V6.0 GA.
If a capability is not visible in the UI, invokable through a route, and backed by
validation evidence, it does not count as shipped.

## Release surfaces

- [V6 GA Control Center](/v6)
- [Agent Network](/v6/agents)
- [Context Fabric](/v6/context)
- [Autonomy Guard](/v6/guard)
- [Replay / Causality](/v6/replay)
- [Workflow 3.0](/v6/workflows)
- [FinOps 3.0](/v6/cost)
- [Governance 2.0](/v6/governance)
- [GitOps Delivery](/v6/gitops)
- [Marketplace 3.0](/v6/marketplace)

## Customer-ready contents

| Item | Status | Notes |
|------|--------|-------|
| Installer / container / Helm | planned | Must be tied to the actual release artifact chain. |
| Release notes | ready | Use this document together with the baseline release note record. |
| Upgrade guide | planned | Needs a concrete step-by-step migration path. |
| Ops runbook | ready | Must describe startup, health checks, rollback, and verification. |
| Security guide | planned | Should capture auth, permissions, audit, and secret handling. |
| Onboarding kit | planned | Should cover first-run validation and operator expectations. |

## GA exit criteria

1. `pnpm lint` passes.
2. `pnpm typecheck` passes.
3. Main V6 surfaces have visible routes.
4. Feature flags are default-off and explicitly controllable.
5. Customer-ready docs resolve without stale placeholders.
6. Remaining planned items are called out as planned, not hidden.

## Related documents

- [`docs/paac-v6.0-baseline-release.md`](../paac-v6.0-baseline-release.md)
- [`docs/paac-v6.0-baseline-release-record.md`](../paac-v6.0-baseline-release-record.md)
- [`docs/v6/v6-beta2-features.md`](./v6-beta2-features.md)
