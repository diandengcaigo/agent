# AgentHub V9 OpenSpec Classification Ledger

## Purpose

Classify the current V8-era OpenSpec items into V8 maintenance, V9 candidate,
future backlog, or historical duplicate groups before any V9 branch is created.

## Classification summary

| Change ID | Current State | Problem | Evidence | Proposed V9 Work Package | Dependencies | V8 Backport | Breaking Change | Customer Evidence | Decision | Decision Basis |
|---|---|---|---|---|---|---|---|---|---|---|
| `add-continuous-compliance` | COMPLETE; beta follow-up open | Trend / risk analysis is explicitly deferred. | `openspec/changes/add-continuous-compliance/tasks.md`, `docs/v8/v8-validation-ledger.md` | V8 Maintenance | policy pack, audit log, support evidence | LOCKED | no | yes | V8 Maintenance | Core compliance runtime is shipped; only follow-up analytics work remains. |
| `add-enterprise-digital-twin` | COMPLETE; beta expansion deferred | Full scenario expansion remains deferred to beta. | `openspec/changes/add-enterprise-digital-twin/tasks.md`, `docs/v8/v8-validation-ledger.md` | Future Backlog | simulation engine, customer scenarios | LOCKED | no | yes | Future Backlog | First POC is complete; the remaining work is deeper scenario breadth, not a new V9 requirement yet. |
| `add-industry-packs` | COMPLETE; ecosystem follow-ups open | Pack composition, import, signing, and cross-org sharing are still deferred. | `openspec/changes/add-industry-packs/tasks.md`, `docs/v8/v8-validation-ledger.md` | V9 Candidate - Reusable Capability Supply Chain | skills, commercialization, federation | LOCKED | no | yes | V9 Candidate | This belongs to the capability supply chain that V9 should unify. |
| `add-skill-evolution` | COMPLETE; publishing / analytics follow-ups open | Policy publishing, analytics, and marketplace features remain deferred. | `openspec/changes/add-skill-evolution/tasks.md`, `docs/v8/v8-validation-ledger.md` | V9 Candidate - Reusable Capability Supply Chain | management console, policy packaging | LOCKED | no | yes | V9 Candidate | This belongs to the capability supply chain that V9 should unify. |
| `add-commercialization` | PASS; packaging / KPI follow-ups open | Commercial workflow packaging and reporting remain deferred. | `openspec/changes/add-commercialization/tasks.md`, `docs/v8/v8-validation-ledger.md` | V9 Candidate - Agent Commerce & Settlement | settlement, budgets, compliance, support | LOCKED | no | yes | V9 Candidate | This belongs to the commerce and settlement loop that V9 should unify. |
| `add-federation-partner-onboarding` | COMPLETE; ecosystem follow-ups open | Partner marketplace / automation remains deferred. | `openspec/changes/add-federation-partner-onboarding/tasks.md`, `docs/v8/v8-validation-ledger.md` | V9 Candidate - Trusted Federation Runtime | identity, compliance, commercialization | LOCKED | no | yes | V9 Candidate | This belongs to the trusted federation runtime that V9 should unify. |
| `add-task-contract-artifact-handoff` | COMPLETE | Task-to-artifact handoff hardening is already integrated. | `openspec/changes/add-task-contract-artifact-handoff/tasks.md` | V8 Maintenance | orchestrator, artifacts | LOCKED | no | yes | V8 Maintenance | This is runtime support, not a new V9 product surface. |
| `add-dispatch-harness-loop` | COMPLETE | Bounded child-task continuation and verification are implemented. | `openspec/changes/add-dispatch-harness-loop/tasks.md` | V8 Maintenance | orchestrator, tool executor | LOCKED | no | yes | V8 Maintenance | This is execution hardening that should stay in the maintenance lane. |
| `add-deterministic-deploy-command` | COMPLETE | Deterministic `/deploy` command and candidate chooser are live. | `openspec/changes/add-deterministic-deploy-command/tasks.md` | V8 Maintenance | deploy helper, message parts | LOCKED | no | yes | V8 Maintenance | This is operator workflow support, not V9 scope. |
| `stabilize-sqlite-abi-scripts` | COMPLETE | Node / Electron ABI gating is now deterministic. | `openspec/changes/stabilize-sqlite-abi-scripts/tasks.md`, `scripts/run-v8-rc-gate.mjs` | V8 Maintenance | electron build, sqlite binding | LOCKED | no | yes | V8 Maintenance | ABI gating is release infrastructure and should not be promoted into V9 scope. |
| `fix-orchestrator-dependency-scheduling` | COMPLETE | Dependency closure hardening is already in the runtime. | `openspec/changes/fix-orchestrator-dependency-scheduling/tasks.md` | V8 Maintenance | orchestrator, plan review | LOCKED | no | yes | V8 Maintenance | This corrects orchestration behavior but does not define a V9 initiative. |
| `enhance-ppt-design-dsl` | COMPLETE | Enhanced PPT DSL and export modes are shipped. | `openspec/changes/enhance-ppt-design-dsl/tasks.md` | V8 Maintenance | artifacts | LOCKED | no | yes | V8 Maintenance | Presentation export polish belongs to the current product line. |
| `ui-refresh-react-bits` | COMPLETE | Refreshed workspace UI is already part of the shipped surface. | `openspec/changes/ui-refresh-react-bits/tasks.md` | V8 Maintenance | frontend shell | LOCKED | no | yes | V8 Maintenance | UI polish is post-POC productization, not a V9 candidate. |
| `add-organizational-memory-fabric` | COMPLETE | Org-scoped memory, lineage, and deletion are already live. | `openspec/changes/add-organizational-memory-fabric/tasks.md`, `docs/v8/v8-validation-ledger.md` | V8 Maintenance | memory fabric, auth, feature flags | LOCKED | no | yes | V8 Maintenance | The capability is already realized; only maintenance remains. |
| `archive/2026-07-12-add-orchestrator-plan-review` | ARCHIVED | Historical planning review was superseded by live plan/review surfaces. | `openspec/changes/archive/2026-07-12-add-orchestrator-plan-review/` | Rejected / Duplicate | current plan review flow | LOCKED | no | historical only | Rejected / Duplicate | The archived change is a historical record, not a V9 intake candidate. |
| `archive/2026-07-12-enhance-artifact-deployment` | ARCHIVED | Historical deployment enhancement was superseded by current release surfaces. | `openspec/changes/archive/2026-07-12-enhance-artifact-deployment/` | Rejected / Duplicate | deploy / artifact delivery flow | LOCKED | no | historical only | Rejected / Duplicate | The archived change is superseded by live deployment behavior. |
| `archive/2026-07-12-enhance-real-deployment-publishing` | ARCHIVED | Historical publishing enhancement was superseded by current release surfaces. | `openspec/changes/archive/2026-07-12-enhance-real-deployment-publishing/` | Rejected / Duplicate | release publishing flow | LOCKED | no | historical only | Rejected / Duplicate | The archived change is a prior experiment, not a V9 candidate. |

## Notes

- The ledger is intentionally conservative.
- `V9 Candidate - Trusted Federation Runtime`, `V9 Candidate - Reusable Capability Supply Chain`, and `V9 Candidate - Agent Commerce & Settlement` are the only V9 directions currently supported by repository evidence.
- `V9 Candidate` means the item may enter V9 planning, but it is not frozen.
- `V8 Maintenance` means the item should stay on the post-GA maintenance lane.
- `Future Backlog` means the item is valid product work, but it is not a V9 commitment yet.
- `Rejected / Duplicate` means the repository already has a live or superseding path.
