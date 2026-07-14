# AgentHub V8 Implementation Ledger

## Purpose

This ledger records the V8 OpenSpec items activated at WP0 and keeps the
implementation status separate from release evidence.

## Activation method

| Field | Value |
|---|---|
| Activation Method | Repository directory operation |
| OpenSpec CLI | UNAVAILABLE |
| Workspace | `develop/v8` |
| Content Integrity Check | PASS |

## Ledger

| Change ID | V8 Work Package | Problem Statement | POC Hypothesis | Acceptance Criteria | Dependencies | Risk Level | Rollback Strategy | Evidence Path | Owner | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| `add-agent-create-wizard` | WP1 | Guided agent creation is missing in the V8 product surface. | A wizard can reduce setup friction without bypassing the agent registry. | Wizard pages, validation, and agent binding smoke all pass. | Agent registry, frontend shell, auth. | Medium | Hide the wizard behind a route flag and keep the existing creation flow. | `openspec/changes/add-agent-create-wizard/` | Product / frontend | ACTIVATED |
| `add-diagram-artifacts` | WP2 | Diagram artifacts need a first-class renderer and export path. | A diagram artifact can be created, previewed, and exported without breaking existing artifacts. | Artifact render, export, and regression checks pass. | Artifact runtime, renderer, storage. | Medium | Keep the renderer behind feature flags and preserve the current artifact type set. | `openspec/changes/add-diagram-artifacts/` | Artifacts / frontend | COMPLETE |
| `add-openai-compatible-custom-provider` | WP3 | V8 needs a broader adapter surface for custom OpenAI-compatible providers. | A custom provider can be configured and exercised without weakening adapter isolation. | Adapter tests, provider smoke, and config validation pass. | Adapter layer, settings, auth. | High | Disable the provider entry and fall back to existing adapters. | `openspec/changes/add-openai-compatible-custom-provider/` | Adapters | COMPLETE |
| `add-organizational-memory-fabric` | WP4 | V8 needs org-scoped memory records with lineage, retention, and controlled retrieval. | Project decisions and execution experience can be written, revised, and searched with org isolation before ranking. | Memory write, search, lineage, revision, and access-control checks pass. | Memory fabric, project workspace, auth, feature flags. | High | Disable the memory route and keep the existing project memory surfaces. | `openspec/changes/add-organizational-memory-fabric/` | Memory / platform | COMPLETE |
| `add-enterprise-digital-twin` | WP5 | V8 needs a read-only digital twin for simulation, failure modes, and capacity planning. | Project snapshots can be cloned into deterministic scenarios before any live state changes. | Scenario creation, snapshot isolation, deterministic simulation, baseline comparison, and lineage checks pass. | Project workspace, simulation engine, feature flags, e2e harness. | High | Disable the simulation route and preserve the live workspace surfaces. | `openspec/changes/add-enterprise-digital-twin/` | Simulation / platform | COMPLETE |
| `add-continuous-compliance` | WP6 | V8 needs reproducible policy, audit, evidence packaging, and replayable compliance runs. | A versioned policy pack can produce deterministic PASS / FAIL / WARN evidence with downloadable packages. | Compliance run, replay, evidence package, lineage, and org isolation checks pass. | Policy engine, audit log, support bundle, evidence gates, harness loop. | High | Disable the compliance route and preserve the current evidence and release surfaces. | `openspec/changes/add-continuous-compliance/` | Compliance / platform | COMPLETE |
| `add-human-agent-workspace` | WP7 | V8 needs a single operator workspace that composes projects, tasks, approvals, artifacts, recovery, and timeline evidence. | Existing project, approval, artifact, and recovery surfaces can be unified without introducing a parallel runtime. | Unified workspace route, project context, approvals, artifacts, recovery, timeline, org isolation, and permission checks pass. | Project runtime, approvals, artifacts, recovery, audit, RBAC, feature flags. | High | Keep the existing project, approval, artifact, and recovery pages and disable the workspace route. | `openspec/changes/add-human-agent-workspace/` | Workspace / platform | COMPLETE |
| `add-task-contract-artifact-handoff` | WP2 / WP3 | Task completion needs a stronger artifact handoff contract. | Task and artifact handoff can be made explicit without breaking orchestration flow. | Orchestration regression and contract tests pass. | Orchestrator, artifact service, event bus. | High | Revert the handoff contract and preserve the existing task completion path. | `openspec/changes/add-task-contract-artifact-handoff/` | Orchestrator | ACTIVATED |
| `enhance-ppt-design-dsl` | WP7 | Presentation export needs a richer DSL and layout model. | The DSL can be expanded without degrading export reliability. | Unit, export smoke, and visual regression checks pass. | Artifact pipeline, presentation renderer. | Medium | Keep the current PPT export path and disable the richer DSL surface. | `openspec/changes/enhance-ppt-design-dsl/` | Artifacts / frontend | ACTIVATED |
| `add-skill-evolution` | WP8 | V8 needs the skill registry treated as a first-class capability with CRUD, import / export, and usage tracking. | The existing registry surface can be formalized without creating a new skill runtime. | Skill CRUD, import / export, usage tracking, and registry presentation checks pass. | Existing skill registry, management console, auth / RBAC, prompt rendering. | Medium | Keep the current registry and management surfaces and do not introduce a parallel executor. | `openspec/changes/add-skill-evolution/` | Skills / platform | COMPLETE |
| `add-industry-packs` | WP9 | V8 needs versioned, installable industry capability packs with clear installation and rollback boundaries. | A trusted built-in pack can be validated, installed, activated, and removed without introducing a marketplace. | Manifest validation, compatibility, install, activate, deactivate, uninstall, and lineage checks pass. | Project templates, skills, policy packs, approval profiles, compliance, audit, RBAC. | High | Keep the existing templates, pack sources, and runtime surfaces; hide the pack route behind a default-off gate. | `openspec/changes/add-industry-packs/` | Packs / platform | COMPLETE |
| `add-commercialization` | WP10 | V8 needs commercialization evidence for settlement, costs, and budgets to be queryable from runtime. | Existing billing and settlement surfaces can be composed into one controlled commercial operations lane without a new billing engine. | Commercialization route, mutation checks, evidence capture, and org-scoped query coverage pass. | Settlement, billing costs, budgets, workspace, portfolio, compliance, support evidence. | Medium | Keep the existing billing and settlement APIs and hide the commercialization surface. | `openspec/changes/add-commercialization/` | Finance / platform | PASS |
| `add-federation-partner-onboarding` | WP11 | V8 needs a controlled federation lane that can onboard partners with explicit trust and runtime boundary checks. | A single partner onboarding flow can prove trust evidence, org isolation, and revocation without a marketplace or new identity runtime. | Canonical federation route, partner trust review, onboarding, revocation, evidence lineage, and org isolation checks pass. | Compliance, workspace, industry packs, commercialization, identity / RBAC, runtime boundary checks. | High | Keep the existing trust, evidence, and identity surfaces; hide the federation route behind a default-off gate. | `openspec/changes/add-federation-partner-onboarding/` | Federation / platform | COMPLETE |
| `add-v8-rc-ga-hardening` | WP12 | V8 needs a deterministic RC / GA hardening lane for release notes, archive sealing, support evidence, and immutable tag governance. | A fixed release gate can produce reproducible upgrade, rollback, smoke, archive, and sign-off evidence without inventing a new release runtime. | ABI sequencing, regression, upgrade / rollback, customer smoke, archive sealing, and tag governance checks pass. | Release record, customer-ready pack, signed archive, ABI guard scripts, compliance, workspace, federation, commercialization. | High | Keep the existing release docs and validation surfaces; disable the hardening lane and preserve the current release record. | `openspec/changes/add-v8-rc-ga-hardening/` | Release / platform | COMPLETE |
| `ui-refresh-react-bits` | WP7 | The working surface needs a visual and interaction refresh. | The refreshed UI can improve usability without changing the shell contract. | Browser smoke, visual QA, and accessibility checks pass. | Frontend shell, shared components, design tokens. | Low | Keep the existing shell and remove the refreshed styling layer. | `openspec/changes/ui-refresh-react-bits/` | Frontend / design | ACTIVATED |

## Status rules

- Implementation: NOT STARTED
- Validation: NOT STARTED
- Release target: V8 POC / Alpha
- V7 backport: FORBIDDEN

## Notes

- The six items stay on `develop/v8`.
- No V8 implementation work may re-enter `maintenance/v7.0.x` by default.
- Any V7 backport exception must be reviewed as a separate maintenance action.

## Execution snapshot

- WP1 First POC: PASS
- WP1 Commit: `ce67aef`
- WP2 OpenSpec: `add-diagram-artifacts`
- WP2 Status: PASS
- WP2 Target: First POC
- WP3 OpenSpec: `add-openai-compatible-custom-provider`
- WP3 Status: PASS
- WP3 Target: First POC
- WP4 OpenSpec: `add-organizational-memory-fabric`
- WP4 Status: PASS
- WP4 Merge Commit: `779babdd`
- WP4 Target: First POC
- WP5 OpenSpec: `add-enterprise-digital-twin`
- WP5 Status: PASS
- WP5 Merge Ready: READY
- WP5 Target: First POC
- WP6 OpenSpec: `add-continuous-compliance`
- WP6 Status: PASS
- WP6 Target: First POC
- WP6 Route: `/v8/compliance`
- WP7 OpenSpec: `add-human-agent-workspace`
- WP7 Status: PASS
- WP7 Commit: `50378b9`
- WP7 Target: First POC
- WP7 Route: `/v8/workspace`
- WP8 OpenSpec: `add-skill-evolution`
- WP8 Status: COMPLETE
- WP8 Target: First POC
- WP8 Route: `/v8/skills`
- WP8 Merge Commit: `0191c98c`
- WP8 Merged-baseline Validation: PASS
- WP9 OpenSpec: `add-industry-packs`
- WP9 First POC: PASS
- WP9 Status: COMPLETE
- WP9 Target: First POC
- WP9 Route: `/v8/industry-packs`
- WP9 Feature Commit: `cb3ad261`
- WP9 Validation Commit: `a270c30d`
- WP9 Merge Commit: `236a2fe0`
- Merged-baseline Validation: PASS
- WP10 OpenSpec: `add-commercialization`
- WP10 Status: PASS
- WP10 Target: Beta.2
- WP10 Route: `/v8/commercialization`
- WP10 Branch: `feature/v8-wp10-commercialization`
- WP10 Objective: Settlement, costs, and budgets are queryable from runtime.
- WP10 First POC: PASS
- WP10 Merge Commit: `8cdad8b9`
- WP10 Validation: PASS
- WP10 Merged-baseline Validation: PASS
- WP11 OpenSpec: `add-federation-partner-onboarding`
- WP11 Status: PASS
- WP11 Target: Beta (provisional)
- WP11 Route: `/v8/federation`
- WP11 Branch: `feature/v8-wp11-federation`
- WP11 Objective: Trust, partner evidence, and runtime boundaries are sealed.
- WP11 Scope Intake: COMPLETE
- WP11 First POC: PASS
- WP11 Feature Commit: `cc3e1598`
- WP11 Validation: PASS
- WP11 Implementation: COMPLETE
- WP12 OpenSpec: `add-v8-rc-ga-hardening`
- WP12 Status: IN PROGRESS
- WP12 Target: RC / GA
- WP12 Route: release closeout docs and gating
- WP12 Branch: `feature/v8-wp12-release-hardening`
- WP12 Objective: Deterministic RC / GA hardening, archive sealing, and immutable tag governance.
- WP12 Scope Intake: COMPLETE
- WP12 Scope: FROZEN
- WP12 New Features: FORBIDDEN
- WP12 Implementation: NOT STARTED
- WP12 Deterministic ABI Gate: PASS
- WP12 Current Phase: RC Observation & GA Readiness
- WP12 Gate Entrypoint: `pnpm gate:v8:rc`
- WP12 Full Local Release Gate: PASS
- WP12 Upgrade / Rollback Rehearsal: PASS
- WP12 Customer Smoke: PASS
- WP12 RC Observation: PASS
- WP12 GA Readiness Review: APPROVED
- WP12 GA Sign-off: READY TO SEAL
- WP12 RC / GA Hardening: COMPLETE
- WP12 V8 GA Tag: `v8.0.0`
- WP12 GA Tag Commit: `7b697042`
- WP12 Post-tag Addendum: `fd62cbb0`
- WP12 Next Phase: `V8 Post-GA Maintenance`
- WP12 Smoke Route Coverage: `/v8`, `/v8/capabilities`, `/v8/docs`, `/v8/poc`, `/v8/poc/sprint-0`, `/v8/poc/sprint-1`, `/v8/portfolio`, `/v8/improvements`, `/v8/memory`, `/v8/digital-twin`, `/v8/simulation`, `/v8/compliance`, `/v8/workspace`, `/v8/skills`, `/v8/industry-packs`, `/v8/commercialization`, `/v8/self-improvement`, `/v8/federation`
- V7 Backport: FORBIDDEN

## Related docs

- [`docs/v8/v8-activation-record.md`](./v8-activation-record.md)
- [`docs/v8/v8-validation-ledger.md`](./v8-validation-ledger.md)
- [`docs/v8/v8-risk-register.md`](./v8-risk-register.md)
- [`docs/v8/v8-master-execution-plan.md`](./v8-master-execution-plan.md)
