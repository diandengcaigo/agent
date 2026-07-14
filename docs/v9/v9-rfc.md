# AgentHub V9 Formal RFC

## Status

| Field | Value |
|---|---|
| V9 RFC | PROPOSED |
| V9 Activation | NOT APPROVED |
| V9 Scope | UNDER STRATEGIC REVIEW |
| V9 Master Plan | DRAFT |
| V9 Implementation | NOT STARTED |
| develop/v9 | NOT CREATED |

## 1. Strategic Definition

| Field | Value |
|---|---|
| V9 Name | Federated Agent Business Network |
| 中文定位 | 跨组织 Agent 商业协作网络 |
| RFC State | PROPOSED |

### Core problem

How can companies and partners publish, discover, invoke, and deliver agent capabilities within trusted boundaries, and then complete cost attribution, budget control, settlement, and reputation updates from verifiable execution evidence?

## 2. Main Business Loop

```text
Partner Onboarding
→ Trust & Runtime Boundary
→ Publish Skills / Industry Packs
→ Capability Discovery
→ Install or Invoke
→ Federated Execution
→ Evidence Verification
→ Cost Attribution
→ Budget Control
→ Settlement
→ Reputation / Renewal
```

RFC rule:

- Any work package that does not strengthen this loop is out of V9 core scope.

## 3. Architecture Increment

### V8

- Single-organization workforce
- Skills
- Packs
- Commercialization
- Federation POC

### V9

- Cross-organization capability directory
- Federated invocation
- Evidence exchange
- Usage metering
- Partner settlement
- Reputation loop

### Explicitly forbidden as new runtimes

- Task Runtime
- Approval Runtime
- Artifact Runtime
- Skill Runtime
- Industry Pack Runtime
- Federation Runtime
- Billing Runtime

V9 may orchestrate and commercialize the shipped V8 surfaces, but it must not create duplicate runtimes.

## 4. Work Package Acceptance Targets

| Work Package | Exit result |
|---|---|
| WP0 | V9 architecture, boundaries, branches, and OpenSpec are formally frozen. |
| WP1 | Partners and capabilities can be discovered, verified, and queried. |
| WP2 | Skills and industry packs can be versioned, published, installed, upgraded, and traced. |
| WP3 | Cross-organization tasks can execute within boundary rules and exchange evidence. |
| WP4 | Usage, cost, budget, and business attribution are queryable and verifiable. |
| WP5 | Settlement drafts, disputes, reputation, and renewal close the commercial loop. |
| WP6 | Real partners and customers validate the network scenarios. |
| WP7 | RC / GA gates, upgrade / rollback, security, and release sign-off are complete. |

## 5. Reference End-to-End Scenario

```text
Organization A onboards Partner B
→ B completes evidence and Trust Review
→ B publishes a Skill and Industry Pack
→ A discovers and installs the capability
→ A routes a constrained task to B
→ B returns Artifact and Evidence
→ A accepts the result
→ System calculates usage and cost
→ Settlement Draft is generated
→ Partner Reputation is updated
```

This scenario is the shared acceptance anchor for WP1 through WP5.

## 6. Success Metrics

### Operational metrics

- Partner onboarding completion rate
- Capability discovery success rate
- Federated execution success rate
- Boundary violation rejection rate
- Evidence verification rate
- Cost attribution coverage
- Settlement reconciliation accuracy
- Credential revocation effectiveness
- Partner incident recovery time
- Cross-organization data leakage: 0

### GA gates

- At least 2 independent organizations
- At least 1 real or equivalent partner
- At least 3 complete federated execution chains
- P0 = 0
- P1 = 0
- Cross-organization isolation tests PASS
- Credential revoke PASS
- Upgrade / rollback PASS

## 7. Non-goals

- Open marketplace
- Real payment gateway
- Tax and invoice system
- Cross-cloud universal identity federation
- Multi-level partner delegation
- Automatic contract signing
- Unapproved autonomous cross-organization execution
- Arbitrary third-party code installation
- Digital Twin expansion
- New V8 runtime

## 8. Risk Decisions

| Risk | RFC decision |
|---|---|
| Cross-organization data leakage | Default deny, least privilege, evidence filtering |
| Credential leakage | Short-lived credentials, rotation, immediate revocation |
| Partner evidence expiry | Automatic downgrade or pause |
| Settlement disputes | Preserve metering, execution, and acceptance evidence |
| Skill / Pack supply chain risk | Manifest, checksum, version, and source controls |
| Cross-organization execution failure | Idempotency, retries, compensation, clear responsibility boundaries |
| ABI drift | Continue as a V8 / V9 baseline engineering gate |

## 9. Decision State

| State | Meaning |
|---|---|
| PROPOSED | RFC is drafted and under strategic review. |
| UNDER REVIEW | Stakeholders are reviewing the RFC. |
| APPROVED | RFC is accepted and may move to WP0 activation. |
| REJECTED | RFC is not accepted. |
| SUPERSEDED | RFC was replaced by a newer approved RFC. |

## 10. Approval Gate

This RFC can move to `APPROVED` only when all of the following are true:

- V9 positioning confirmed
- Main business loop confirmed
- WP0–WP7 boundaries confirmed
- Reference scenario confirmed
- Architecture reuse boundaries confirmed
- Initial OpenSpec mapping complete
- Customer / partner validation scenario confirmed
- Security and data-sovereignty review PASS
- V8 maintenance boundary locked
- Release philosophy confirmed

## 11. Relation to Other Documents

- [`docs/v9/v9-pre-rfc.md`](./v9-pre-rfc.md) is the strategic input record.
- [`docs/v9/v9-master-execution-plan.md`](./v9-master-execution-plan.md) is the draft delivery plan.
- [`docs/v9/v9-openspec-classification-ledger.md`](./v9-openspec-classification-ledger.md) is the current intake classification ledger.
- [`docs/v9/v9-activation-record.md`](./v9-activation-record.md) is the activation boundary record.
