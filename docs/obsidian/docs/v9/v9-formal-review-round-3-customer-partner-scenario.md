# AgentHub V9 RFC Formal Review - Round 3: Customer / Partner Scenario

## Review status

| Field | Value |
|---|---|
| RFC Formal Review | IN PROGRESS |
| Strategic / Scope Review | PASS |
| Security / Data Sovereignty Review | PASS |
| Customer / Partner Scenario Review | PASS |
| V9 Activation | NOT APPROVED |
| V9 Implementation | NOT STARTED |
| develop/v9 | NOT CREATED |

## Review record

| Review ID | Scenario Step | Customer Role | Partner Role | RFC Requirement | Current Coverage | Finding | Risk Level | Required Change | Blocking Status | Owner Document | Closure Evidence | Result |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| CSPR-01 | Organization A onboards Partner B | Customer Org Admin, Customer Approver | Partner Admin | Reference end-to-end scenario; partner onboarding | RFC §6 reference scenario and master plan customer scenario coverage | The main scenario is defined as an end-to-end acceptance anchor and is not limited to a single org flow. | Medium | No further change required. | Closed | `docs/v9/v9-rfc.md` | RFC section 6 reference scenario | PASS |
| CSPR-02 | B completes Trust Review | Security Reviewer, Customer Auditor | Partner Admin | Trust review, runtime boundary, evidence verification | RFC §6 customer value rationale, §4 security baseline, master plan review coverage | Trust Review is explicitly required before publishing or invoking partner capabilities. | High | No further change required. | Closed | `docs/v9/v9-rfc.md` | RFC section 4 and 6 trust references | PASS |
| CSPR-03 | B publishes Skill / Industry Pack | Platform Reviewer, Customer Approver | Partner Publisher | Capability supply chain and publication governance | RFC §6 partner operating lifecycle, capability lifecycle | Capability publishing is separated from execution and tied to a governed lifecycle. | High | No further change required. | Closed | `docs/v9/v9-rfc.md` | RFC capability lifecycle and partner lifecycle sections | PASS |
| CSPR-04 | A discovers capability | Customer Operator | Partner Publisher | Discovery and capability query | RFC §2 main loop, §6 customer value rationale | Discovery is a distinct step and not conflated with install or invoke. | Medium | No further change required. | Closed | `docs/v9/v9-rfc.md` | RFC section 6 install / invoke boundaries | PASS |
| CSPR-05 | A installs or invokes the capability | Customer Operator, Customer Approver | Partner Operator | Install and invoke boundary, approval, non-goal constraints | RFC §6 install and invoke boundaries | Install and invoke are now separated with explicit storage, execution, and authorization rules. | High | No further change required. | Closed | `docs/v9/v9-rfc.md` | RFC section 6 install / invoke boundaries | PASS |
| CSPR-06 | B executes the task and returns Artifact / Evidence | Customer Operator, Customer Auditor | Partner Operator | Evidence authenticity, artifact return boundary, execution authorization | RFC §4 security baseline, §6 evidence package | Execution evidence and artifact return are defined without creating a new runtime. | High | No further change required. | Closed | `docs/v9/v9-rfc.md` | RFC security baseline and evidence package section | PASS |
| CSPR-07 | A accepts the result and the system calculates Usage / Cost | Customer Approver, Finance Reviewer | Partner Admin | Budget control, usage attribution, cost metadata | RFC §6 customer value rationale, §6 evidence package, §9 risk decisions | The value case and cost control rationale are explicit, and budget boundary remains separate from settlement. | High | No further change required. | Closed | `docs/v9/v9-rfc.md` | RFC customer value rationale and evidence package | PASS |
| CSPR-08 | Settlement Draft is generated | Finance Reviewer, Customer Approver | Partner Admin | Settlement draft, commercial boundary, non-goals | RFC §6 commercial boundary, §8 non-goals | Settlement is defined as a draft subject to review, not a real payment or invoice system. | High | No further change required. | Closed | `docs/v9/v9-rfc.md` | RFC commercial boundary section | PASS |
| CSPR-09 | Reputation / Renewal is updated | Customer Approver, Customer Auditor | Partner Admin | Reputation, renewal, suspension, revocation | RFC §4 security baseline, §6 capability lifecycle, §6 exception and dispute scenarios | Reputation and renewal are tied to governed lifecycle states and exit handling. | Medium | No further change required. | Closed | `docs/v9/v9-rfc.md` | RFC capability lifecycle and exception table | PASS |
| CSPR-10 | Exception and dispute handling | Customer Auditor, Security Reviewer, Finance Reviewer | Partner Admin, Partner Operator | Trust failure, capability rejection, revocation, pause, timeout, artifact rejection, evidence failure, budget overrun, settlement rejection, deletion, exit | RFC §6 exception and dispute scenarios, §8 non-goals | The RFC now covers success and failure paths with system state, allowed actions, forbidden actions, responsible party, evidence retention, recovery, and close conditions. | High | No further change required. | Closed | `docs/v9/v9-rfc.md` | RFC exception and dispute table | PASS |
| CSPR-11 | Customer archetypes and operating model | Platform Reviewer, Customer Approver | Partner Admin | Customer value and role clarity | RFC §6 customer value rationale, customer archetypes, roles and permissions | The RFC now explains why customers would choose V9 over building directly, using plain APIs, or skipping evidence and budget controls. | Medium | No further change required. | Closed | `docs/v9/v9-rfc.md` | RFC customer value rationale and archetype table | PASS |
| CSPR-12 | Evidence chain completeness | Customer Auditor, Finance Reviewer | Partner Publisher, Partner Operator | Evidence package | RFC §6 evidence package | The RFC now enumerates the required evidence package and ties it to reviewable scenario steps. | High | No further change required. | Closed | `docs/v9/v9-rfc.md` | RFC evidence package list | PASS |

## Review conclusion

Customer / Partner Scenario Review: PASS

This review is limited to documentation alignment and does not authorize V9 activation or implementation. The RFC and master plan now define a complete customer / partner scenario, explicit install and invoke boundaries, partner operating flow, capability lifecycle, exception handling, and evidence requirements.

## Closure evidence

- `docs/v9/v9-rfc.md`
- `docs/v9/v9-master-execution-plan.md`
- `docs/v9/v9-formal-review-round-1.md`
- `docs/v9/v9-formal-review-round-2-security-data-sovereignty.md`
- `docs/v9/v9-activation-record.md`

