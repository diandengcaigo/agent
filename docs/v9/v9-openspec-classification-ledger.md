# AgentHub V9 OpenSpec Classification Ledger

## Purpose

Classify the current V8-era OpenSpec items into V8 maintenance, V9 candidate,
future backlog, or historical duplicate groups before any V9 branch is created.

## Classification summary

| Change ID | Current State | Source capability | V9 delta required | Reuse boundary | New OpenSpec required | Proposed V9 work package | V8 Backport | Customer evidence | Decision | Decision basis |
|---|---|---|---|---|---|---|---|---|---|---|
| `add-federation-partner-onboarding` | COMPLETE; ecosystem follow-ups open | Federation partner onboarding | Trusted partner directory, boundary enforcement, revocation, and partner ops | Reuse identity, compliance, and audit surfaces only | NO | WP1 / WP3 foundation | LOCKED | yes | V9 Candidate | This is the trust and partner foundation for V9. |
| `add-skill-evolution` | COMPLETE; publishing / analytics follow-ups open | Skill evolution | Cross-org publishing, versioned discovery, compatibility, provenance, and usage intelligence | Reuse shipped skill lifecycle and validation primitives only | NO | WP2 foundation | LOCKED | yes | V9 Candidate | This belongs to the capability supply chain that V9 should unify. |
| `add-industry-packs` | COMPLETE; ecosystem follow-ups open | Industry packs | Capability composition, install / upgrade / uninstall governance, provenance, and packaging traceability | Reuse pack manifest / install primitives only | NO | WP2 foundation | LOCKED | yes | V9 Candidate | This belongs to the capability supply chain that V9 should unify. |
| `add-commercialization` | PASS; packaging / KPI follow-ups open | Commercialization | Cross-org metering, cost attribution, settlement drafts, dispute lineage, and reputation integration | Reuse billing / settlement evidence and budget surfaces only | NO | WP4 / WP5 foundation | LOCKED | yes | V9 Candidate | This belongs to the commerce and settlement loop that V9 should unify. |
| `add-enterprise-digital-twin` | COMPLETE; beta expansion deferred | Enterprise digital twin | Full scenario expansion remains deferred to beta | Reuse simulation evidence only | TBD | Future Backlog | LOCKED | yes | Future Backlog | First POC is complete; the remaining work is deeper scenario breadth, not a new V9 requirement yet. |
| `add-continuous-compliance` | COMPLETE; beta follow-up open | Continuous compliance | Trend / risk analysis is explicitly deferred | Reuse policy pack, audit log, and support evidence only | TBD | Future Backlog | LOCKED | yes | Future Backlog | Core compliance runtime is shipped; only follow-up analytics work remains. |
| `add-task-contract-artifact-handoff` | COMPLETE | Task contract artifact handoff | No V9 delta; runtime support only | Maintenance lane only | NO | V8 Maintenance | LOCKED | yes | V8 Maintenance | This is runtime support, not a new V9 product surface. |
| `add-dispatch-harness-loop` | COMPLETE | Dispatch harness loop | No V9 delta; execution hardening only | Maintenance lane only | NO | V8 Maintenance | LOCKED | yes | V8 Maintenance | This is execution hardening that should stay in the maintenance lane. |
| `add-deterministic-deploy-command` | COMPLETE | Deterministic deploy command | No V9 delta; release command support only | Maintenance lane only | NO | V8 Maintenance | LOCKED | yes | V8 Maintenance | This is operator workflow support, not V9 scope. |
| `stabilize-sqlite-abi-scripts` | COMPLETE | SQLite ABI gate scripts | No V9 delta; ABI gate hardening only | Maintenance lane only | NO | V8 Maintenance | LOCKED | yes | V8 Maintenance | ABI gating is release infrastructure and should not be promoted into V9 scope. |
| `fix-orchestrator-dependency-scheduling` | COMPLETE | Orchestrator dependency scheduling | No V9 delta; orchestrator hardening only | Maintenance lane only | NO | V8 Maintenance | LOCKED | yes | V8 Maintenance | This corrects orchestration behavior but does not define a V9 initiative. |
| `enhance-ppt-design-dsl` | COMPLETE | PPT design DSL | No V9 delta; artifact export polish only | Maintenance lane only | NO | V8 Maintenance | LOCKED | yes | V8 Maintenance | Presentation export polish belongs to the current product line. |
| `ui-refresh-react-bits` | COMPLETE | React bits UI refresh | No V9 delta; UI polish only | Maintenance lane only | NO | V8 Maintenance | LOCKED | yes | V8 Maintenance | UI polish is post-POC productization, not a V9 candidate. |
| `add-organizational-memory-fabric` | COMPLETE | Organizational memory fabric | No V9 delta; shipped memory surface maintenance only | Maintenance lane only | NO | V8 Maintenance | LOCKED | yes | V8 Maintenance | The capability is already realized; only maintenance remains. |
| `archive/2026-07-12-add-orchestrator-plan-review` | ARCHIVED | Historical planning review | Historical only | Current plan review flow | NO | Rejected / Duplicate | LOCKED | historical only | Rejected / Duplicate | The archived change is a historical record, not a V9 intake candidate. |
| `archive/2026-07-12-enhance-artifact-deployment` | ARCHIVED | Historical deployment enhancement | Historical only | Deploy / artifact delivery flow | NO | Rejected / Duplicate | LOCKED | historical only | Rejected / Duplicate | The archived change is superseded by live deployment behavior. |
| `archive/2026-07-12-enhance-real-deployment-publishing` | ARCHIVED | Historical publishing enhancement | Historical only | Release publishing flow | NO | Rejected / Duplicate | LOCKED | historical only | Rejected / Duplicate | The archived change is a prior experiment, not a V9 candidate. |

## Notes

- The ledger is intentionally conservative.
- `V9 Candidate - Trusted Federation Runtime`, `V9 Candidate - Reusable Capability Supply Chain`, and `V9 Candidate - Agent Commerce & Settlement` are the only V9 directions currently supported by repository evidence.
- `V9 Candidate` means the item may enter V9 planning, but it is not frozen.
- `V8 Maintenance` means the item should stay on the post-GA maintenance lane.
- `Future Backlog` means the item is valid product work, but it is not a V9 commitment yet.
- `Rejected / Duplicate` means the repository already has a live or superseding path.
- The RFC is the authoritative source for how the candidate directions are composed into WP1-WP7.

## WP1 intake classification

| Change ID | Current State | Source capability | V9 delta required | Reuse boundary | New OpenSpec required | Proposed V9 work package | V8 Backport | Customer evidence | Decision | Decision basis |
|---|---|---|---|---|---|---|---|---|---|---|
| `add-federated-partner-capability-directory` | COMPLETE; scope intake complete | Federated partner and capability directory | Org-scoped partner and capability projection, trust state projection, lifecycle projection, audit lineage, and controlled metadata drafts; no remote execution or install / invoke path | Reuse federation identity, skill registry, industry pack registry, org identity, RBAC, RLS, audit lineage, and feature flags | YES | WP1 | LOCKED | yes | V9 Candidate | First WP1 intake OpenSpec for the federated directory projection. |

## WP2 intake classification

| Change ID | Current State | Source capability | V9 delta required | Reuse boundary | New OpenSpec required | Proposed V9 work package | V8 Backport | Customer evidence | Decision | Decision basis |
|---|---|---|---|---|---|---|---|---|---|---|
| `add-federated-capability-supply-chain` | COMPLETE; merged and closed | Federated capability supply chain | Org-scoped skill and pack projection, provenance, lifecycle, trust state, and eligibility projection; no install / invoke runtime | Reuse skill registry, industry pack registry, federation trust, org identity, RBAC, RLS, audit lineage, and feature flags | YES | WP2 | LOCKED | yes | V9 Candidate | First WP2 intake OpenSpec for the federated supply-chain projection; implementation has been merged into `develop/v9`. |

## WP2 notes

- The WP2 intake OpenSpec is scope-only and does not authorize implementation.
- The supply-chain projection must remain read-first, org-scoped, no-new-runtime,
  and reuse-first.
- The intake record is now closed with implementation, validation, closeout,
  and merge evidence.

## WP3 intake classification

| Change ID | Current State | Source capability | V9 delta required | Reuse boundary | New OpenSpec required | Proposed V9 work package | V8 Backport | Customer evidence | Decision | Decision basis |
|---|---|---|---|---|---|---|---|---|---|---|
| `add-federated-execution-evidence-exchange` | CREATED; scope intake complete | Federated execution and evidence exchange | Governed cross-organization execution requests, approval projection, artifact return references, evidence envelopes, and recovery / replay boundaries; no new runtime or commerce system | Reuse task runtime, Approval Center, Artifact Runtime, recovery / replay, federation trust, org identity, RBAC, RLS, audit lineage, and feature flags | YES | WP3 | LOCKED | yes | V9 Candidate | First WP3 intake OpenSpec for the federated execution and evidence exchange control plane. |

## WP3 notes

- The WP3 intake OpenSpec is scope-first and does not authorize implementation
  by itself.
- The execution and evidence boundary must remain governed, org-scoped, and
  no-new-runtime.
- Recovery and replay must remain bounded by the approved policy and evidence
  envelope.

## WP4 intake classification

| Change ID | Current State | Source capability | V9 delta required | Reuse boundary | New OpenSpec required | Proposed V9 work package | V8 Backport | Customer evidence | Decision | Decision basis |
|---|---|---|---|---|---|---|---|---|---|---|
| `add-federated-usage-metering-cost-attribution` | COMPLETE; scope intake complete | Federated usage metering, budget control, cost attribution, and dispute-ready lineage | Org-scoped usage projection, budget check projection, cost attribution projection, and dispute-ready lineage; no settlement, reputation, or payment path | Reuse V8 Commercialization, V8 Cost ledger, existing budget capability, audit / evidence, org identity, RBAC, RLS, WP3 execution records, and feature flags | YES | WP4 | LOCKED | yes | V9 Candidate | First WP4 intake OpenSpec for the usage, budget, and cost boundary projection. |

## WP4 notes

- The WP4 intake OpenSpec is scope-only and does not authorize implementation.
- The cost boundary projection must remain read-first, org-scoped,
  no-new-runtime, and reuse-first.
- Settlement, reputation, and payment behavior remain outside WP4.
- WP4 final validation, closeout, and merge are complete.

## WP5 intake classification

| Change ID | Current State | Source capability | V9 delta required | Reuse boundary | New OpenSpec required | Proposed V9 work package | V8 Backport | Customer evidence | Decision | Decision basis |
|---|---|---|---|---|---|---|---|---|---|---|
| `add-partner-settlement-reputation-renewal` | CREATED; scope intake complete | Partner settlement, reputation, renewal, and lifecycle feedback | Settlement drafts, reputation / renewal signals, partner lifecycle feedback, and evidence-backed settlement lineage; no payment, bank rails, invoice, tax, or clearing runtime | Reuse WP5 usage metering, WP5 cost attribution, V8 Commercialization, Audit / Evidence, Organization / RBAC / RLS, and Federation Partner Identity | YES | WP5 | LOCKED | yes | V9 Candidate | First WP5 intake OpenSpec for the governed commercial close-loop and partner lifecycle review surface. |

## WP5 notes

- The WP5 intake OpenSpec is scope-complete and does not authorize
  implementation by itself.
- The settlement, reputation, and renewal boundary must remain reuse-first,
  org-scoped, and no-new-runtime.
- Real payment, bank rails, invoices, tax, and automatic clearing remain
  outside WP5.
- The WP5 activation gate record now separates governance completion from
  feature branch creation.

## WP6 intake classification

| Change ID | Current State | Source capability | V9 delta required | Reuse boundary | New OpenSpec required | Proposed V9 work package | V8 Backport | Customer evidence | Decision | Decision basis |
|---|---|---|---|---|---|---|---|---|---|---|
| `add-customer-validation-network-operations` | Scope intake complete; scope freeze complete; OpenSpec created; implementation in progress; first POC pass; beta follow-up pass | Customer validation and network operations | Customer validation evidence projection, network operations review surface, validation ledger / release record joins, and org-scoped scenario verification; no new runtime or marketplace behavior | Reuse WP1-WP5 evidence chain, validation ledger, audit / evidence, org identity, RBAC, RLS, and existing Playwright / release validation surfaces | YES | WP6 | LOCKED | yes | V9 Candidate | WP6 is the validation-ledger-driven follow-up change and must remain reuse-first and no-new-runtime; the first POC and beta follow-up now cover detail-path, trend, and exception-state evidence. |

## WP6 notes

- The WP6 intake OpenSpec is scope-only and does not authorize implementation.
- The customer validation and network operations boundary must remain
  reuse-first, org-scoped, and no-new-runtime.
- Customer validation, release evidence, and network operations review remain
  outside payment, banking, invoice, tax, and marketplace behavior.

## WP7 intake classification

| Change ID | Current State | Source capability | V9 delta required | Reuse boundary | New OpenSpec required | Proposed V9 work package | V8 Backport | Customer evidence | Decision | Decision basis |
|---|---|---|---|---|---|---|---|---|---|---|
| `add-v9-rc-ga-hardening` | Scope intake complete; reuse audit complete; release gate freeze complete; OpenSpec created; OpenSpec validation pass; implementation readiness approved; feature branch created and pushed; implementation in progress; first slice pass; first POC pass; beta follow-up pass; hardening validation pass; validation pass; closeout complete; merge complete; RC / GA execution not started | RC / GA hardening | Deterministic release gate sequencing, ABI preparation order, release evidence sealing, and immutable tag governance | Reuse V8 release record, RC observation record, GA closeout plan, signed package archive, ABI guard scripts, and release validation commands | YES | WP7 | LOCKED | yes | V9 Candidate | First WP7 path for V9 release-control hardening and immutable release evidence. |

## WP7 notes

- The WP7 OpenSpec is scope-only and does not authorize RC / GA execution by
  itself.
- The release-control boundary must remain reuse-first, repo-scoped, and
  no-new-runtime.
- Immutable tags, release records, and evidence sealing remain outside product
  feature delivery.
- Implementation readiness is approved; feature branching is now authorized,
  hardening implementation is in progress, hardening validation passes,
  validation passes, closeout is complete, merge is complete, and RC / GA
  execution remains unauthorized until release-control promotion is authorized.
- RC readiness review is approved; RC tag creation, Observation, and GA
  sign-off remain unauthorized until explicitly authorized.
- RC activation / release preparation is complete; the frozen release source
  has already produced installer, manifest, install / upgrade / rollback
  evidence, and the published tag now anchors RC Observation, which has now
  been completed and closed.

## WP1 notes

- The WP1 intake OpenSpec is scope-only and does not authorize implementation.
- The directory projection must remain read-first, org-scoped, no-new-runtime,
  and reuse-first.
