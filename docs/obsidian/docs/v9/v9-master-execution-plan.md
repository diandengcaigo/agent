# AgentHub V9 Master Execution Plan

## Strategy source

- Authoritative strategy source: [`docs/v9/v9-rfc.md`](./v9-rfc.md)
- This plan is the RFC-aligned approved draft for V9; implementation remains blocked until scope freeze and activation approval.

## Status

| Field | Value |
|---|---|
| Status | APPROVED |
| V9 Activation | COMPLETE |
| Scope | FROZEN |
| Release Target | COMMITTED |
| Implementation Authorization | WP3 READY FOR IMPLEMENTATION |

## Baseline

| Field | Value |
|---|---|
| V8 GA Tag | `v8.0.0` |
| V8 GA Commit | `7b69704251ee298380db2f3a1cf909adb45df97f` |
| V8 Final Record Commit | `601f9cd5` |
| Post-tag Addendum | `fd62cbb0` |
| V8 Current Phase | `Post-GA Maintenance` |
| V9 Current Phase | `GA Closeout / Post-tag Release COMPLETE` |

## Working positioning

| Field | Value | Status |
|---|---|---|
| V9 Name | Federated Agent Business Network | PROVISIONAL |
| V9 Objective | Connect the shipped V8 capability platform into a measurable, reusable, and billable inter-organization agent network. | PROVISIONAL |
| Primary Users | Platform operators, partner admins, customer admins, finance / ops owners, and support owners. | PROVISIONAL |
| Primary Business Loop | Partner onboarding -> trust & runtime boundary -> publish -> discovery -> install / invoke -> federated execution -> evidence verification -> cost attribution -> budget control -> settlement draft -> reputation / renewal. | CONFIRMED |
| Architecture Delta from V8 | V9 adds a cross-organization network and commercial settlement layer above the shipped V8 surfaces. | PROVISIONAL |
| Required Customer Scenarios | Partner onboarding, capability publishing, trusted federation execution, usage metering, budget control, settlement, and renewal / revocation. | CONFIRMED |
| Non-goals | New V8 features, duplicate runtimes, ungoverned marketplace behavior, direct code execution, native payment gateway / invoice / tax engines, or V8 backports. | CONFIRMED |
| Success Metrics | Customer evidence completeness, trusted partner adoption, billed usage coverage, settlement accuracy, and lower maintenance friction. | PROVISIONAL |
| Release Philosophy | Evidence-gated, immutable-tagged, maintenance-first, and customer-feedback-driven. | CONFIRMED |

## Customer scenario coverage

- The RFC defines the reference customer and partner scenarios, including the full evidence chain, exception paths, and commercial boundary.
- The master plan uses those scenarios as review inputs only.
- No scenario here authorizes implementation, branch creation, or activation.

## V8 / V9 boundary

- `maintenance/v7.0.x` and V8 post-GA lanes only accept security, P0/P1, and data-integrity fixes.
- No V9 feature backports are allowed into V8 maintenance.
- V9 planning may reuse shipped V8 surfaces, but it may not duplicate their runtimes.
- `develop/v9` has been created from the approved baseline commit and pushed to `origin`.
- WP0 is closed; WP1 scope intake, implementation, and merge closeout are complete.
- WP2 scope intake, implementation, validation, closeout, and merge are complete.
- WP3 scope intake, OpenSpec validation, and implementation readiness are
  complete, but WP3 implementation is not started.
- WP4 validation, closeout, and merge are complete.
- WP5 scope intake is complete, the WP5 OpenSpec is created and validated, and
  readiness is approved.
- The WP5 activation gate record has been exercised, the first implementation
  slice is complete, the first POC has passed, and the beta follow-up,
  validation, closeout, and merge are now complete on the feature branch and
  merged into `develop/v9`.
- WP6 scope intake, scope freeze, and OpenSpec validation are complete, and
  implementation readiness is approved while the first implementation slice is
  in progress on the authorized feature branch.
- The WP1 OpenSpec was scope-only during implementation and is now a closed first-POC record.
- WP7 implementation is now in progress on the authorized feature branch, and
  the first slice is limited to deterministic gate orchestration, ABI
  sequencing, release smoke, production audit, and evidence capture.
- WP7 first POC and beta follow-up are complete, hardening validation passes,
  final validation passes, closeout is complete, and merge is complete.
- RC readiness review is approved.
- RC release preparation is complete, the release package has been built from
  the frozen RC source baseline, install / upgrade / rollback evidence has
  been captured, the immutable tag has been published, and RC Observation is
  complete.
- RC tag creation is complete, RC Observation is complete, GA readiness
  review is approved, GA sign-off is approved, and the immutable GA tag
  `v9.0.0` has been published and peeled.
- The GA release record and post-tag closeout are complete, and the release
  target is now committed.

## Formal review boundary

This document is a review draft only. The entries below describe the intended V9 scope boundaries for review; they do not authorize implementation.
- Data sovereignty, credential isolation, and evidence retention rules are defined in the RFC security baseline.

## RFC trace matrix

| RFC requirement | Work package | OpenSpec source | Status |
|---|---|---|---|
| Partner trust | WP1 | `add-federated-partner-capability-directory` | mapped |
| Capability supply chain | WP2 | `add-skill-evolution`, `add-industry-packs` | mapped |
| Cross-org execution | WP3 | delta from federation onboarding + execution evidence | mapped |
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
| WP0 | Record the V9 architecture, boundary, and scope freeze conditions for formal review. | RFC under formal review, V8 maintenance locked, baseline validation PASS. | Architecture and review boundary are documented; activation remains blocked. | `add-v8-rc-ga-hardening`-style governance docs only, if needed for review traceability. | V8 GA record, RFC, activation record. | No V9 feature work, no `develop/v9`. | Signed review record and architecture evidence. | Any feature implementation or branch creation. |
| WP1 | Federated partner and capability directory. | WP1 scope intake complete; trust boundary model confirmed. | Partners and capabilities can be discovered, verified, and queried; first POC is merged and closed. | `add-federated-partner-capability-directory`. | Identity, RBAC, audit log, compliance rules. | Cross-org access must be denied by default. | Partner onboarding and directory query evidence. | Marketplace, autonomous execution. |
| WP2 | Skill and industry pack supply chain. | WP1 directory foundation ready; packaging rules confirmed; WP2 implementation readiness approved. | Skills and packs can be versioned, published, installed, upgraded, and traced. | `add-skill-evolution`, `add-industry-packs`. | WP1, V8 skill / pack surfaces, compliance gates. | No arbitrary code installation. | Versioned pack install / upgrade / uninstall evidence. | Duplicate runtimes, external marketplace. |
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

## Planning approval controls

### WP dependency order and allowed parallelism

- Core sequence:
  - WP0 Activation and Architecture Freeze
  - WP1 Partner and Capability Directory
  - WP2 Capability Supply Chain
  - WP3 Federated Execution and Evidence Exchange
  - WP4 Usage Metering, Budget and Cost Attribution
  - WP5 Settlement and Reputation
  - WP6 Customer Validation and Network Operations
  - WP7 RC / GA Hardening
- Allowed parallel design work:
  - WP1 directory model may be designed alongside WP2 supply-chain schema.
  - WP3 evidence contract may be designed alongside WP4 metering contract.
- Forbidden shortcuts:
  - WP3 may not bypass the trust and supply-chain foundations.
  - WP5 may not bypass WP4 metering.
  - WP6 may not bypass the validated evidence chain.

### WP0 special boundary

- WP0 may be defined in this document, but it cannot be executed until Activation Approval exists.
- WP0 is the future activation and architecture freeze package, not a current action item.
- WP0 exit criteria for the eventual activation run must include:
  - Activation decision approved
  - Scope freeze recorded
  - `develop/v9` created
  - Architecture Decision Records approved
  - V8 reuse boundaries frozen
  - Security and sovereignty controls mapped
  - WP1 OpenSpec creation authorized
  - Validation baseline confirmed

### OpenSpec creation timing

- RFC stage: no functional OpenSpec creation.
- Master Plan Approval: approve mapping and creation conditions only.
- Scope Freeze: lock the expected OpenSpec list.
- WP0 Activation: authorize the first work-package OpenSpec.
- Each WP may create only its own OpenSpec when authorized.
- The plan must not pre-create all WP1–WP7 OpenSpecs at once.

### V8 reuse boundary

- V9 must not rebuild:
  - Task Runtime
  - Approval Center
  - Artifact Runtime
  - Skill Runtime
  - Industry Pack Runtime
  - Federation base capabilities
  - Cost base ledger
  - Audit / Evidence base infrastructure
- V9 may add:
  - Cross-org directory
  - Cross-org trust contract
  - Capability publish and discovery
  - Restricted remote invocation
  - Evidence exchange
  - Inter-org usage attribution
  - Settlement draft
  - Partner reputation
  - Network operations

### Security gate inheritance

- The security baseline from RFC review is a hard exit condition for every WP, not only WP7.
- WP1: organization isolation, directory visibility, partner identity boundaries.
- WP2: supply-chain source, version, signature, and revocation.
- WP3: authorization, data sovereignty, evidence integrity.
- WP4: metering anti-tamper, budget isolation, sensitive-data minimization.
- WP5: dispute handling, freeze behavior, reputation traceability.
- WP6: customer validation with data and permission controls.
- WP7: full-chain regression and release evidence.

### Customer evidence gates

- Every WP pass must be supported by more than a code test.
- Evidence types should include:
  - UI surface
  - API validation
  - Permission validation
  - Organization isolation
  - Automated tests
  - E2E path
  - Audit lineage
  - Customer-facing evidence
  - Rollback / failure evidence
  - Documentation
- Evidence strength should increase by stage:
  - First POC
  - Internal Alpha
  - Partner Beta
  - Customer Validation
  - RC
  - GA

### Resources and responsibility

- Program Owner
- Architecture Owner
- Security Owner
- Data Sovereignty Reviewer
- Runtime Owner
- Product Owner
- Customer Validation Owner
- Release Owner

### RC / GA path

```text
First POC
→ Internal Alpha
→ Partner Beta
→ Customer Validation
→ RC Readiness
→ RC
→ Observation
→ GA Readiness
→ GA Sign-off
→ Immutable Tag
→ Post-tag Release Record
```

- The `better-sqlite3` Node / Electron ABI gate remains part of the release baseline.
- ABI risk is a release-baseline concern, not a WP7-only cleanup task.

## Scope freeze

### Frozen in scope

1. Federated Partner and Capability Directory
2. Skill and Industry Pack Supply Chain
3. Cross-organization Execution Orchestration
4. Evidence Exchange and Verification
5. Cross-organization Usage Metering
6. Budget and Cost Attribution
7. Settlement Draft
8. Partner Reputation and Renewal
9. Customer Validation
10. Network Operations
11. RC / GA Hardening

### Frozen out of scope

- New Task Runtime
- New Approval Center
- New Artifact Runtime
- New Skill Runtime
- New Industry Pack Runtime
- New general Federation Runtime
- Open Marketplace
- Arbitrary third-party code installation
- Real payment gateway
- Automatic fund transfer
- Tax system
- Invoice system
- Unapproved autonomous cross-organization execution
- Digital Twin large-scale expansion
- Continuous Compliance large-scale expansion
- V8 / V9 feature backports into V7

### Freeze baseline

- RFC review closeout
- Master plan approval review
- OpenSpec classification ledger
- Security / data sovereignty review
- Customer / partner scenario review
- Scope freeze review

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

## Review sequence

1. Confirm strategic and scope consistency.
2. Complete Security / Data Sovereignty Review.
3. Confirm customer / partner scenarios.
4. Approve the V9 master plan.
5. Freeze V9 scope.
6. Review activation decision readiness.
7. Reconfirm activation conditions and veto conditions before any implementation authorization is considered.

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
- [`docs/v9/v9-formal-review-closeout.md`](./v9-formal-review-closeout.md)
- [`docs/v9/v9-master-plan-approval-review.md`](./v9-master-plan-approval-review.md)
- [`docs/v9/v9-scope-freeze-review.md`](./v9-scope-freeze-review.md)
- [`docs/v9/v9-activation-decision-review.md`](./v9-activation-decision-review.md)
