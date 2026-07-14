# AgentHub V9 Master Execution Plan

## Strategy source

- Authoritative strategy source: [`docs/v9/v9-rfc.md`](./v9-rfc.md)
- This plan is the RFC-aligned delivery draft for V9, not a scope-free strategy note.

## Status

| Field | Value |
|---|---|
| Status | DRAFT |
| V9 Activation | NOT APPROVED |
| Scope | READY FOR FORMAL REVIEW |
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
| Primary Business Loop | Partner onboarding -> trust & runtime boundary -> capability publication -> discovery / install / invoke -> federated execution -> evidence verification -> cost attribution -> budget control -> settlement -> reputation / renewal. | CONFIRMED |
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

## RFC trace matrix

| RFC requirement | Work package | OpenSpec source | Status |
|---|---|---|---|
| Partner trust | WP1 | `add-federation-partner-onboarding` | mapped |
| Capability supply chain | WP2 | `add-skill-evolution`, `add-industry-packs` | mapped |
| Cross-org execution | WP3 | delta from federation onboarding + execution evidence | TBD |
| Metering and cost | WP4 | `add-commercialization` | mapped |
| Settlement and reputation | WP5 | delta from commercialization + federation runtime | TBD |
| Customer validation | WP6 | validation-ledger-driven follow-up change | TBD |
| RC / GA hardening | WP7 | release-hardening change | TBD |

## Candidate work packages

| Candidate package | Source evidence | Disposition | Notes |
|---|---|---|---|
| Trusted federation runtime | `add-federation-partner-onboarding` | V9 Candidate | Partner lifecycle, trust evidence, runtime boundaries, and revocation. |
| Reusable capability supply chain | `add-skill-evolution`, `add-industry-packs` | V9 Candidate | Skills and packs become the network's reusable capability layer. |
| Agent commerce and settlement | `add-commercialization` | V9 Candidate | Metering, budgeting, cost attribution, and settlement. |
| Customer stabilization and feedback loop | `add-enterprise-digital-twin`, `add-continuous-compliance` | Future Backlog | Valid product work, but not frozen as a V9 commitment. |
| Runtime and release hardening carry-over | `add-task-contract-artifact-handoff`, `add-dispatch-harness-loop`, `add-deterministic-deploy-command`, `stabilize-sqlite-abi-scripts`, `fix-orchestrator-dependency-scheduling`, `enhance-ppt-design-dsl`, `ui-refresh-react-bits`, `add-organizational-memory-fabric` | V8 Maintenance | These stay on the post-GA maintenance lane and are not treated as V9 scope. |

## Work packages

| Work package | Objective | Entry criteria | Exit criteria | OpenSpec mapping | Dependencies | Security boundary | Customer evidence | Out of scope |
|---|---|---|---|---|---|---|---|---|
| WP0 | Freeze the V9 architecture, branch policy, and delivery boundary. | RFC approved, V8 maintenance locked, baseline validation PASS. | Architecture and branch model frozen; activation gates defined. | `add-v8-rc-ga-hardening`-style release gate / activation docs if needed for governance only. | V8 GA record, RFC, activation record. | No V9 feature work, no `develop/v9`. | Signed activation record, architecture review evidence. | Any feature implementation. |
| WP1 | Federated partner and capability directory. | V9 activation approved; trust boundary model confirmed. | Partners and capabilities can be discovered, verified, and queried. | `add-federation-partner-onboarding`. | Identity, RBAC, audit log, compliance rules. | Cross-org access must be denied by default. | Partner onboarding and directory query evidence. | Marketplace, autonomous execution. |
| WP2 | Skill and industry pack supply chain. | WP1 directory foundation ready; packaging rules confirmed. | Skills and packs can be versioned, published, installed, upgraded, and traced. | `add-skill-evolution`, `add-industry-packs`. | WP1, V8 skill / pack surfaces, compliance gates. | No arbitrary code installation. | Versioned pack install / upgrade / uninstall evidence. | Duplicate runtimes, external marketplace. |
| WP3 | Cross-organization execution and evidence exchange. | WP1 and WP2 foundations ready; trust and supply chain mapped. | Federated tasks can run within boundary rules and exchange evidence. | New delta required from federation runtime and evidence exchange. | WP1, WP2, evidence chain, dispatch / replay hardening. | No unapproved autonomous cross-org execution. | At least one constrained federated execution with evidence. | New task runtime, unrestricted routing. |
| WP4 | Usage metering, budget, and cost attribution. | WP3 evidence chain ready; cost signals available. | Usage, cost, and budget are attributable and verifiable by org / partner / capability. | `add-commercialization`. | WP3, settlement evidence, support bundle chain. | No payment gateway or tax engine. | Metered usage and attribution report evidence. | Real payment processing, invoices, tax. |
| WP5 | Partner settlement and reputation. | WP4 metering live; partner identity and execution evidence available. | Settlement records, disputes, reputation, and renewal flow are governed. | New delta required from commercialization + federation runtime. | WP4, partner trust, evidence records, support ops. | Settlement changes must preserve evidence lineage. | Settlement draft, dispute, renewal / revoke evidence. | Automatic contract signing, open marketplace. |
| WP6 | Customer validation and network operations. | WP1-WP5 exit criteria met; partner/customer scenarios defined. | Real partners and customers validate network scenarios. | New validation-ledger change. | WP1-WP5, customer evidence, release record. | Customer data isolation and revocation must pass. | Independent customer / partner validation evidence. | Feature expansion, broad scenario sprawl. |
| WP7 | RC / GA hardening. | WP1-WP6 complete; scope frozen; release gates defined. | RC / GA gates, upgrade / rollback, security, and release sign-off are complete. | New release-hardening change. | WP1-WP6, release evidence, signed package archive. | Immutable tags, no tag movement. | RC / GA sign-off and sealed package evidence. | New V9 capability work. |

## OpenSpec mapping

| Change ID | Source capability | V9 delta required | Reuse boundary | New OpenSpec required | Classification | V9 relation |
|---|---|---|---|---|---|---|
| `add-federation-partner-onboarding` | V8 federation onboarding | Trusted partner directory, boundary enforcement, revocation, and partner ops | Reuse identity, compliance, and audit surfaces only | NO | V9 Candidate - Trusted Federation Runtime | Partner lifecycle, trust evidence, and runtime boundaries |
| `add-skill-evolution` | V8 skill evolution | Cross-org publishing, versioned discovery, compatibility, provenance, and usage intelligence | Reuse shipped skill lifecycle and validation primitives only | NO | V9 Candidate - Reusable Capability Supply Chain | Skill publishing, versioning, and usage intelligence |
| `add-industry-packs` | V8 industry packs | Capability composition, install / upgrade / uninstall governance, provenance, and packaging traceability | Reuse pack manifest / install primitives only | NO | V9 Candidate - Reusable Capability Supply Chain | Pack composition, validation, install, and usage |
| `add-commercialization` | V8 commercialization | Cross-org metering, cost attribution, settlement drafts, dispute lineage, and reputation integration | Reuse billing / settlement evidence and budget surfaces only | NO | V9 Candidate - Agent Commerce & Settlement | Metering, cost attribution, budgets, and settlement |
| `add-enterprise-digital-twin` | V8 simulation follow-up | Scenario expansion and observability follow-up remain deferred | Reuse simulation evidence only | TBD | Future Backlog | Scenario expansion follow-up |
| `add-continuous-compliance` | V8 compliance follow-up | Trend / risk analysis and operational compliance are deferred | Reuse policy / audit / evidence primitives only | TBD | Future Backlog | Trend / risk follow-up |
| `add-task-contract-artifact-handoff` | V8 maintenance | No V9 delta; runtime support only | Maintenance lane only | NO | V8 Maintenance | Runtime support |
| `add-dispatch-harness-loop` | V8 maintenance | No V9 delta; execution hardening only | Maintenance lane only | NO | V8 Maintenance | Execution hardening |
| `add-deterministic-deploy-command` | V8 maintenance | No V9 delta; release command support only | Maintenance lane only | NO | V8 Maintenance | Release command support |
| `stabilize-sqlite-abi-scripts` | V8 maintenance | No V9 delta; ABI gate hardening only | Maintenance lane only | NO | V8 Maintenance | ABI gate hardening |
| `fix-orchestrator-dependency-scheduling` | V8 maintenance | No V9 delta; orchestrator hardening only | Maintenance lane only | NO | V8 Maintenance | Orchestrator hardening |
| `enhance-ppt-design-dsl` | V8 maintenance | No V9 delta; artifact export polish only | Maintenance lane only | NO | V8 Maintenance | Artifact export polish |
| `ui-refresh-react-bits` | V8 maintenance | No V9 delta; UI polish only | Maintenance lane only | NO | V8 Maintenance | UI polish |
| `add-organizational-memory-fabric` | V8 maintenance | No V9 delta; shipped memory surface maintenance only | Maintenance lane only | NO | V8 Maintenance | Shipped memory surface maintenance |
| `archive/2026-07-12-add-orchestrator-plan-review` | archived duplicate | Historical planning review was superseded | Historical only | NO | Rejected / Duplicate | The archived change is a historical record, not a V9 intake candidate. |
| `archive/2026-07-12-enhance-artifact-deployment` | archived duplicate | Historical deployment enhancement was superseded | Historical only | NO | Rejected / Duplicate | The archived change is superseded by live deployment behavior. |
| `archive/2026-07-12-enhance-real-deployment-publishing` | archived duplicate | Historical publishing enhancement was superseded | Historical only | NO | Rejected / Duplicate | The archived change is a prior experiment, not a V9 candidate. |

## Architecture gates

1. V8 maintenance boundary remains locked.
2. Baseline validation remains at least as strong as the V8 GA gate.
3. Existing shipped V8 surfaces remain the source of truth for reuse.
4. No duplicate runtime may be introduced for federation, capability packaging, or settlement.
5. Any new V9 candidate must preserve org isolation, auditability, and rollback paths.
6. The RFC is the authoritative strategy source for all V9 scope decisions.

## Customer validation gates

1. Post-GA customer evidence is queryable.
2. Customer scenarios are written before scope freeze.
3. Support evidence remains linked to the sealed V8 release chain.
4. Future V9 scenarios must be measurable and repeatable.
5. V9 activation remains blocked until the customer scenarios are confirmed.
6. WP1-WP7 exit criteria must match the RFC acceptance targets.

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
- RFC drift between the strategy source and the delivery plan.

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
