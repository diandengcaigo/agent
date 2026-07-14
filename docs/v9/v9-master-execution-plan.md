# AgentHub V9 Master Execution Plan

## Status

| Field | Value |
|---|---|
| Status | DRAFT |
| V9 Activation | NOT APPROVED |
| Scope | NOT FROZEN |
| Release Target | NOT COMMITTED |
| Implementation Authorization | NONE |

## Baseline

| Field | Value |
|---|---|
| V8 GA Tag | `v8.0.0` |
| V8 GA Commit | `7b69704251ee298380db2f3a1cf909adb45df97f` |
| V8 Final Record Commit | `601f9cd5` |
| Post-tag Addendum | `fd62cbb0` |
| V8 Current Phase | `Post-GA Maintenance` |
| V9 Current Phase | `Planning & OpenSpec Intake` |

## Working positioning

| Field | Value | Status |
|---|---|---|
| V9 Name | Federated Agent Business Network | PROVISIONAL |
| V9 Objective | Connect the shipped V8 capability platform into a measurable, reusable, and billable inter-organization agent network. | PROVISIONAL |
| Primary Users | Platform operators, partner admins, customer admins, finance / ops owners, and support owners. | PROVISIONAL |
| Primary Business Loop | Partner onboarding -> trust boundary -> publish capabilities -> discovery -> install or invoke -> federated execution -> evidence verification -> cost attribution -> budget control -> settlement -> reputation / renewal. | CONFIRMED |
| Architecture Delta from V8 | V9 adds a cross-organization network and commercial settlement layer above the shipped V8 surfaces. | PROVISIONAL |
| Required Customer Scenarios | Partner onboarding, capability publishing, trusted federation execution, usage metering, budget control, settlement, and renewal / revocation. | CONFIRMED |
| Non-goals | New V8 features, duplicate runtimes, ungoverned marketplace behavior, direct code execution, native payment gateway / invoice / tax engines, or V8 backports. | CONFIRMED |
| Success Metrics | Customer evidence completeness, trusted partner adoption, billed usage coverage, settlement accuracy, and lower maintenance friction. | PROVISIONAL |
| Release Philosophy | Evidence-gated, immutable-tagged, maintenance-first, and customer-feedback-driven. | CONFIRMED |

## V8 / V9 boundary

- `maintenance/v7.0.x` and V8 post-GA lanes only accept security, P0/P1, and data-integrity fixes.
- No V9 feature backports are allowed into V8 maintenance.
- V9 planning may reuse shipped V8 surfaces, but it may not duplicate their runtimes.
- `develop/v9` is forbidden until the activation gates are satisfied.

## Candidate work packages

| Candidate package | Source evidence | Disposition | Notes |
|---|---|---|---|
| Trusted federation runtime | `add-federation-partner-onboarding` | V9 Candidate | Partner lifecycle, trust evidence, runtime boundaries, and revocation. |
| Reusable capability supply chain | `add-skill-evolution`, `add-industry-packs` | V9 Candidate | Skills and packs become the network's reusable capability layer. |
| Agent commerce and settlement | `add-commercialization` | V9 Candidate | Metering, budgeting, cost attribution, and settlement. |
| Customer stabilization and feedback loop | `add-enterprise-digital-twin`, `add-continuous-compliance` | Future Backlog | Valid product work, but not frozen as a V9 commitment. |
| Runtime and release hardening carry-over | `add-task-contract-artifact-handoff`, `add-dispatch-harness-loop`, `add-deterministic-deploy-command`, `stabilize-sqlite-abi-scripts`, `fix-orchestrator-dependency-scheduling`, `enhance-ppt-design-dsl`, `ui-refresh-react-bits`, `add-organizational-memory-fabric` | V8 Maintenance | These stay on the post-GA maintenance lane and are not treated as V9 scope. |

## Work packages

| Work package | Scope | Exit condition |
|---|---|---|
| WP0 | V9 activation and architecture freeze | Positioning confirmed, gate review passed, and branch policy frozen. |
| WP1 | Federated partner and capability directory | Trusted partner / capability directory is live. |
| WP2 | Skill and industry pack supply chain | Capability publishing, validation, install, and provenance are live. |
| WP3 | Cross-organization execution and evidence exchange | Federated task execution and evidence exchange are measurable. |
| WP4 | Usage metering, budget, and cost attribution | Usage and cost are attributable per org, partner, and capability. |
| WP5 | Partner settlement and reputation | Settlement records and partner reputation / renewal flows are governed. |
| WP6 | Customer validation and network operations | Customer scenarios and network ops evidence are confirmed. |
| WP7 | RC / GA hardening | Release, archive, and immutable tag governance are sealed. |

## OpenSpec mapping

| Change ID | Classification | V9 relation |
|---|---|---|
| `add-industry-packs` | V9 Candidate - Reusable Capability Supply Chain | Pack composition, validation, install, and usage |
| `add-skill-evolution` | V9 Candidate - Reusable Capability Supply Chain | Skill publishing, versioning, and usage intelligence |
| `add-commercialization` | V9 Candidate - Agent Commerce & Settlement | Metering, cost attribution, budgets, and settlement |
| `add-federation-partner-onboarding` | V9 Candidate - Trusted Federation Runtime | Partner lifecycle, trust evidence, and runtime boundaries |
| `add-enterprise-digital-twin` | Future Backlog | Scenario expansion follow-up |
| `add-continuous-compliance` | Future Backlog | Trend / risk follow-up |
| `add-task-contract-artifact-handoff` | V8 Maintenance | Runtime support |
| `add-dispatch-harness-loop` | V8 Maintenance | Execution hardening |
| `add-deterministic-deploy-command` | V8 Maintenance | Release command support |
| `stabilize-sqlite-abi-scripts` | V8 Maintenance | ABI gate hardening |
| `fix-orchestrator-dependency-scheduling` | V8 Maintenance | Orchestrator hardening |
| `enhance-ppt-design-dsl` | V8 Maintenance | Artifact export polish |
| `ui-refresh-react-bits` | V8 Maintenance | UI polish |
| `add-organizational-memory-fabric` | V8 Maintenance | Shipped memory surface maintenance |

## Architecture gates

1. V8 maintenance boundary remains locked.
2. Baseline validation remains at least as strong as the V8 GA gate.
3. Existing shipped V8 surfaces remain the source of truth for reuse.
4. No duplicate runtime may be introduced for federation, capability packaging, or settlement.
5. Any new V9 candidate must preserve org isolation, auditability, and rollback paths.

## Customer validation gates

1. Post-GA customer evidence is queryable.
2. Customer scenarios are written before scope freeze.
3. Support evidence remains linked to the sealed V8 release chain.
4. Future V9 scenarios must be measurable and repeatable.
5. V9 activation remains blocked until the customer scenarios are confirmed.

## Branch model

```text
develop/v9
├─ feature/v9-wp1-federated-partner-directory
├─ feature/v9-wp2-capability-supply-chain
├─ feature/v9-wp3-cross-org-execution
├─ feature/v9-wp4-metering-attribution
├─ feature/v9-wp5-settlement-reputation
├─ feature/v9-wp6-network-operations
├─ feature/v9-wp7-rc-ga-hardening
└─ release/v9.0.0-{alpha.1|alpha.2|beta.1|beta.2|rc.1}
```

## Release sequence

1. Confirm V9 positioning.
2. Approve the V9 master plan.
3. Freeze V9 scope.
4. Classify initial OpenSpecs.
5. Pass the architecture review.
6. Create `develop/v9`.
7. Execute Alpha.
8. Execute Beta.
9. Execute RC.
10. Seal GA.

## Risks and exit criteria

### Risks

- Premature scope freeze before customer scenarios are confirmed.
- Carry-over V8 maintenance work bleeding into V9 scope.
- Candidate overload without a single V9 positioning statement.
- ABI or release-gate drift being mistaken for feature work.
- Federation trust or settlement scope expanding into a new runtime.

### Exit criteria

- V9 Positioning: CONFIRMED
- V9 Master Plan: APPROVED
- V9 Scope: FROZEN
- Initial OpenSpec Classification: COMPLETE
- Architecture Review: PASS
- V8 Maintenance Boundary: LOCKED
- Baseline Validation: PASS
- Initial Customer Scenarios: CONFIRMED
- Release Target Governance: DEFINED

## Related docs

- [`docs/v9/v9-activation-record.md`](./v9-activation-record.md)
- [`docs/v9/v9-pre-rfc.md`](./v9-pre-rfc.md)
- [`docs/v9/v9-openspec-classification-ledger.md`](./v9-openspec-classification-ledger.md)
- [`docs/v9/v9-risk-register.md`](./v9-risk-register.md)
