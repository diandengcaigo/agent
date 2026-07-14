# AgentHub V9 Formal RFC

## Status

| Field | Value |
|---|---|
| V9 RFC | FORMALLY REVIEWED |
| V9 Activation | COMPLETE |
| V9 Scope | FROZEN |
| V9 Master Plan | APPROVED |
| V9 Implementation | ACTIVATED — WP1 NOT STARTED |
| develop/v9 | CREATED AND PUSHED |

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
→ Publish
→ Discovery
→ Install / Invoke
→ Federated Execution
→ Evidence Verification
→ Cost Attribution
→ Budget Control
→ Settlement Draft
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

## 4. Security / Data Sovereignty Baseline

### Data classification and ownership

| Data class | Data owner | Processor | Allowed use | Allowed storage location | Retention | Deletion responsibility | Export / disclosure | Dispute handling |
|---|---|---|---|---|---|---|---|---|
| Organization-owned data | Source organization | Source org systems and approved counterpart processors | Local operations, approved federation input, and accepted evidence lineage | Source organization boundary unless explicitly shared | Source policy | Source organization | Source org controlled export only | Source org policy and contract terms |
| Partner-owned data | Partner organization | Approved provider runtime and evidence boundary | Approved scope execution only | Partner boundary unless contractually shared | Partner policy | Partner organization | Partner-controlled export only | Partner policy and partner contract |
| Shared execution input | Caller and provider organizations | Approved execution runtime | Single-task execution only | Minimum necessary transient copy in approved runtime | Task-bound or policy-bound | Caller and provider per responsibility split | No default export; only approved summary | Execution record and policy decision |
| Derived artifact | Producing organization or jointly agreed owner | Artifact return boundary and consumer workspace | Result delivery and review | Recipient workspace or approved artifact store | Policy-bound | Producing side for source cleanup; recipient for accepted copy | Controlled export by owner | Artifact lineage and acceptance record |
| Execution evidence | Producing runtime and producing org | Evidence verification boundary | Verification, audit, and dispute resolution | Approved evidence store | Policy-bound, longer than transient inputs | Producing organization | Controlled evidence export only | Evidence lineage is authoritative |
| Usage / cost metadata | Billing / finance owner organization | Commercialization boundary | Metering, attribution, and budget control | Approved commercial ledger | Finance policy | Billing owner | Aggregated export only unless approved | Ledger and budget dispute record |
| Settlement metadata | Settlement owner organization | Settlement boundary | Drafting, dispute handling, renewal | Approved settlement ledger | Contract / finance policy | Settlement owner | Controlled export only | Settlement draft and dispute lineage |
| Reputation data | Reputation / ops owner organization | Reputation boundary | Renewal, trust scoring, pause / revoke decisions | Approved trust ledger | Policy-bound | Reputation owner | Controlled export only | Trust review and reversal record |
| Credentials and secrets | Issuing organization | Credential boundary only | Authentication, authorization, revocation, and audit | Secret store or short-lived token boundary only | Short-lived or policy-bound | Issuing organization | Never export in clear text | Revocation log and issuance record |

### Data sovereignty and residency boundary

- Only the minimum necessary data may cross organization boundaries.
- Partner-owned data stays in the source organization unless the RFC and contract explicitly allow transfer.
- Shared execution input may cross boundaries only as a task-scoped, policy-approved, minimum-necessary payload.
- Derived artifacts may leave the provider boundary only after the approved artifact return step.
- Execution evidence may cross boundaries only as verifiable evidence, not as an unrestricted raw data copy.
- Usage, cost, settlement, and reputation metadata may be exchanged only in the forms required for attribution, billing, dispute handling, or renewal.
- Credentials and secrets never leave the issuing boundary in reusable clear text.
- Cross-region or cross-country transfer requires explicit policy approval from both organizations and the governing contract.
- Remote partners may persist task input only when the approved scope, retention, and deletion obligations explicitly allow it.

### Trust and runtime boundary

- Caller organization: initiates the federated request and owns the approved scope.
- Provider organization: executes the approved capability and returns evidence and artifacts.
- Federation control plane: routes approval, policy, budget, and revocation decisions.
- Execution runtime: runs only the approved scope and cannot expand it.
- Evidence verification boundary: validates execution facts without exposing unnecessary source data.
- Credential boundary: issues, rotates, and revokes short-lived access only.
- Artifact return boundary: returns approved artifacts without creating a new artifact runtime.

### Identity and credential isolation

- Organization identity, partner identity, and service identity are distinct.
- Short-lived credentials are required for federated execution.
- Credential issuance, rotation, expiry, and revocation must be auditable.
- Least privilege is the default for every cross-organization call.
- Shared long-lived master keys are forbidden.
- Credentials must not appear in artifacts, evidence payloads, or settlement records.
- Partner identities must never receive caller-internal tokens or admin identities.

### Execution authorization

Each federated execution must bind all of the following:

- Caller Organization
- Provider Organization
- Approved Capability
- Approved Scope
- Input Classification
- Policy Decision
- Budget Boundary
- Execution Time Window
- Evidence Requirements
- Revocation Status

Unapproved autonomous cross-organization execution remains a non-goal.

### Evidence authenticity and anti-tamper

- Evidence Producer
- Evidence Consumer
- Execution ID
- Capability Version
- Policy Version
- Input Hash
- Artifact Hash
- Timestamp
- Signature or attestation
- Replay Reference
- Retention policy

Evidence is not a raw data copy.
Evidence must not reveal sensitive caller input.
Evidence must be verifiable without overexposing internal implementation details.

### Deletion, revocation, and exit

- New calls stop immediately when a partner is paused, revoked, or exits.
- In-flight work is handled by the governing policy and contract.
- Credentials are revoked through the issuing boundary.
- Cached and temporary data are deleted or sealed according to policy.
- Evidence is retained for the required audit or dispute period.
- Installed skills or packs lose authority when the partner is revoked.
- Historical artifacts remain accessible only under the approved retention and access policy.
- Settlement disputes can freeze the related commercial records.

### Security failure modes and blockers

- Data ownership is unclear.
- Data residency or cross-border rules are unclear.
- A partner can access data outside the approved task scope.
- Credentials cannot be reliably revoked.
- Evidence cannot be verified or may be forged.
- Cross-organization calls lack organizational isolation.
- Sensitive input may enter logs, artifacts, or cost records.
- Partner exit cannot delete or seal governed data.

Any of the above conditions is an activation blocker until resolved.

## 5. Work Package Acceptance Targets

| Work Package | Exit result |
|---|---|
| WP0 | V9 architecture, boundary, scope, and intake freeze are recorded; implementation remains blocked. |
| WP1 | Partners and capabilities can be discovered, verified, and queried. |
| WP2 | Skills and industry packs can be versioned, published, installed, upgraded, and traced. |
| WP3 | Cross-organization tasks can execute within boundary rules and exchange evidence. |
| WP4 | Usage, cost, budget, and business attribution are queryable and verifiable. |
| WP5 | Settlement drafts, disputes, reputation, and renewal close the commercial loop. |
| WP6 | Real partners and customers validate the network scenarios. |
| WP7 | RC / GA gates, upgrade / rollback, security, and release sign-off are complete. |

## 6. Reference End-to-End Scenario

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

### Customer value rationale

Organization A uses V9 because:

- It does not want to build and operate every external specialist capability itself.
- It needs stronger governance than a plain API call can provide.
- It needs a Partner Trust Review before trusting external execution.
- It needs both install and invoke modes because some capabilities are governed assets while others are remote executions.
- It needs Evidence Verification to support audit, disputes, and acceptance.
- It needs Budget Control because usage and cost must be bounded before settlement.
- It needs Settlement Draft rather than instant settlement because human review and contract rules remain in the loop.

### Customer archetypes

| Customer type | Core pain | Motivation | Decision maker | Operator | Approver | Verifier | Cost bearer |
|---|---|---|---|---|---|---|---|
| Internal AI platform team | External capability governance is fragmented | Reuse partner capabilities without losing control | Platform lead | Platform operator | Security / platform reviewer | Auditor | Platform budget owner |
| Business team needing specialist capability | Team lacks a niche skill or pack | Acquire approved external capability on demand | Business owner | Team operator | Org approver | Team reviewer | Business budget owner |
| Enterprise customer with compliance needs | Needs evidence and auditability for outsourced capability work | Use external partners with traceable evidence and controlled settlement | Procurement / compliance lead | Ops owner | Security / finance reviewer | Auditor | Procurement / finance owner |

### Partner operating lifecycle

Partner B must have a real operating flow, not just an abstract capability label:

1. Apply for onboarding.
2. Submit identity and organization materials.
3. Complete Trust Review.
4. Declare Runtime Boundary.
5. Register Capability.
6. Submit version and dependency details.
7. Declare data requirements.
8. Declare output and Evidence format.
9. Accept review outcome.
10. Publish the approved capability.
11. Pause or suspend when required.
12. Update version and dependencies under review.
13. Revoke capability when necessary.
14. Exit under governed deletion and retention rules.

### Capability lifecycle

| State | Who can trigger | Install allowed | Invoke allowed | Existing installs | In-flight tasks | Evidence validity | Settlement |
|---|---|---|---|---|---|---|---|
| Draft | Partner publisher | No | No | None | None | No | No |
| Under Review | Partner publisher or reviewer | No | No | None | None | No | No |
| Approved | Reviewer | No | No | None | None | Not yet active | No |
| Published | Partner publisher | Yes | Yes | Active installs allowed | Approved tasks allowed | Yes | Yes |
| Suspended | Partner admin or reviewer | No new installs | No new invokes | Existing installs may be frozen | New starts blocked | Limited by policy | May freeze |
| Deprecated | Partner publisher or reviewer | New installs discouraged or blocked | Allowed only if policy permits | Existing installs continue per policy | Existing tasks continue per policy | Yes with version note | Yes if policy allows |
| Revoked | Partner admin, reviewer, or policy engine | No | No | Existing installs lose authority | New starts blocked; in-flight work ends by policy | Evidence remains for audit | Freeze if dispute applies |

### Install and invoke boundaries

#### Install

- Install applies to a capability reference, version, or approved package.
- Install occurs inside the caller organization boundary.
- Install may copy a package only when the RFC, policy, and contract allow it; otherwise it registers a governed reference.
- Version pinning must be explicit.
- Updates require the approved owner and policy path.
- Revocation invalidates future use and may disable existing local registrations.
- Offline use is allowed only when the approval policy explicitly permits it.

#### Invoke

- Invoke executes in the provider organization or the approved execution boundary.
- Inputs go only to the approved execution scope.
- The provider owns execution of the task.
- Authorization has a bounded lifetime.
- Timeout and failure handling must be explicit in the request policy.
- Costs are measured against the approved budget boundary.
- Evidence returns through the evidence boundary, not by leaking internal state.

### Roles and permissions

| Role | Who starts | Who approves | Who executes | Who accepts | Who audits | Who can pause or revoke |
|---|---|---|---|---|---|---|
| Customer Org Admin | Customer org | Customer approver / security reviewer | N/A | N/A | Customer auditor | Customer Org Admin or policy engine |
| Customer Operator | Customer org | Customer approver where needed | N/A | N/A | Customer auditor | No |
| Customer Approver | Customer org | Yes | N/A | N/A | Customer auditor | No |
| Customer Auditor | Customer org | No | No | No | Yes | No |
| Partner Admin | Partner org | Yes for partner-side actions | No | No | Partner auditor / reviewer | Yes |
| Partner Publisher | Partner org | For publishing flow | No | No | Partner auditor | No |
| Partner Operator | Partner org | No | Yes for approved execution boundary | No | Partner auditor | No |
| Platform Reviewer | Platform org | Yes for platform controls | No | No | Yes | Yes for platform policy |
| Security Reviewer | Security org | Yes for security gates | No | No | Yes | Yes for security gate failures |
| Finance Reviewer | Finance org | Yes for settlement / budget gates | No | No | Yes | Yes for budget disputes |

### Exception and dispute scenarios

| Scenario | System state | Allowed actions | Forbidden actions | Responsible party | Evidence retention | Recovery path | Dispute close condition |
|---|---|---|---|---|---|---|---|
| Trust Review not passed | Capability not active | Fix materials, resubmit | Publish or invoke | Partner Admin | Review record only | Re-review | Trust approval |
| Capability review failed | Draft / rejected | Revise and resubmit | Install or invoke | Partner Publisher | Review trail | Re-submit version | Review approval |
| Version revoked | Capability invalidated | Migrate or remove installs | New invokes | Partner Admin | Revocation record | Replace version | Replacement or closure |
| Partner paused | Partner suspended | Resume review, stop new work | New execution starts | Partner Admin / reviewer | Pause record | Unpause or revoke | Reinstatement or exit |
| Execution timeout | In-flight task failed | Retry or compensate | Unbounded retry | Provider operator | Execution record | Retry under policy | Completion or cancellation |
| Artifact rejected | Acceptance pending | Fix and resubmit | Treat as accepted | Provider operator | Artifact lineage | Rework | Acceptance or rejection record |
| Evidence verification failed | Evidence invalid | Re-run or inspect chain | Use unverified evidence | Platform / reviewer | Failure trace | Re-verify | Valid evidence chain |
| Budget exceeded | Budget boundary hit | Pause, adjust, or seek approval | Continue unbounded spending | Finance reviewer | Budget record | Re-approve or stop | Approved budget change |
| Metering mismatch | Ledger disagreement | Reconcile | Settle as-is | Finance / platform reviewer | Metering trace | Reconcile ledger | Agreed ledger state |
| Settlement draft rejected | Draft not accepted | Revise draft | Auto-settle | Finance reviewer | Draft and rejection record | Redraft | Accepted draft |
| Partner disputes acceptance | Acceptance contested | Re-open review | Destroy evidence | Customer / partner reviewers | Full evidence chain | Arbitration | Signed resolution |
| Customer requests deletion | Data subject or customer request | Delete or seal governed data | Retain without policy basis | Customer admin / privacy owner | Deletion record | Confirm deletion | Deletion confirmation |
| Relationship terminated | Partner exit | Seal or delete per policy | New work or retention by default | Partner Admin / platform reviewer | Exit record | Governed closure | Exit sign-off |

### Evidence package

Each main scenario must be supportable by a verifiable evidence package that includes:

- Partner onboarding record
- Trust review decision
- Runtime boundary declaration
- Capability publication record
- Capability version
- Install or invoke authorization
- Approval record
- Execution record
- Artifact reference
- Evidence package
- Usage record
- Cost attribution
- Budget decision
- Settlement draft
- Reputation update
- Audit lineage

### Commercial boundary

- No real payment gateway.
- No tax system.
- No invoice system.
- No automatic fund transfer.
- No open marketplace.
- No arbitrary third-party code installation.
- No unapproved autonomous cross-organization execution.

`Settlement Draft` means a draft settlement record derived from verified usage, cost, acceptance, and contract rules, and it remains subject to review.

## 7. Success Metrics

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

## 8. Non-goals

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

## 9. Risk Decisions

| Risk | RFC decision |
|---|---|
| Cross-organization data leakage | Default deny, least privilege, evidence filtering |
| Credential leakage | Short-lived credentials, rotation, immediate revocation |
| Partner evidence expiry | Automatic downgrade or pause |
| Settlement disputes | Preserve metering, execution, and acceptance evidence |
| Skill / Pack supply chain risk | Manifest, checksum, version, and source controls |
| Cross-organization execution failure | Idempotency, retries, compensation, clear responsibility boundaries |
| ABI drift | Continue as a V8 / V9 baseline engineering gate |
| Data ownership ambiguity | Default deny until the owner, processor, and retention rules are explicit |
| Residency ambiguity | Do not cross regions or countries unless both policies and contracts allow it |
| Revocation failure | Treat as a hard blocker for activation and partner trust |
| Evidence tampering | Reject the evidence chain until signature and replay checks pass |

## 10. Decision State

| State | Meaning |
|---|---|
| PROPOSED | RFC is drafted and under strategic review. |
| UNDER REVIEW | Stakeholders are reviewing the RFC. |
| APPROVED | RFC is accepted and may move to WP0 activation. |
| REJECTED | RFC is not accepted. |
| SUPERSEDED | RFC was replaced by a newer approved RFC. |

## 11. Approval Gate

This RFC can move to `APPROVED` only when all of the following are true:

- Strategic / Scope Review PASS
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

## 12. Relation to Other Documents

- [`docs/v9/v9-pre-rfc.md`](./v9-pre-rfc.md) is the strategic input record.
- [`docs/v9/v9-master-execution-plan.md`](./v9-master-execution-plan.md) is the draft delivery plan.
- [`docs/v9/v9-openspec-classification-ledger.md`](./v9-openspec-classification-ledger.md) is the current intake classification ledger.
- [`docs/v9/v9-activation-record.md`](./v9-activation-record.md) is the activation boundary record and tracks the current formal-review phase.
- [`docs/v9/v9-formal-review-round-1.md`](./v9-formal-review-round-1.md) records the first formal review round.
- [`docs/v9/v9-formal-review-closeout.md`](./v9-formal-review-closeout.md) records the formal review closeout.
- [`docs/v9/v9-master-plan-approval-review.md`](./v9-master-plan-approval-review.md) records the master plan approval review.
- [`docs/v9/v9-scope-freeze-review.md`](./v9-scope-freeze-review.md) records the scope freeze review.
- [`docs/v9/v9-activation-decision-review.md`](./v9/v9-activation-decision-review.md) records the activation decision review.
