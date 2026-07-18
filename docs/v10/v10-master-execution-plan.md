# AgentHub V10 Master Execution Plan

## Strategy source

- Authoritative strategy source: [`docs/v10/v10-rfc.md`](./v10-rfc.md)
- POC决策记录: [`docs/v10/v10-poc-decision-record.md`](./v10-poc-decision-record.md)
- This plan is the RFC-aligned execution decomposition for V10; implementation remains blocked until architecture freeze and activation approval.

## Status

| Field | Value |
|---|---|
| Status | DRAFT |
| V10 Activation | BLOCKED (pending architecture freeze) |
| Scope | DRAFT (pending formal review) |
| Release Target | TBD |
| Implementation Authorization | BLOCKED (pending activation) |

## Baseline

| Field | Value |
|---|---|
| V9 GA Tag | `v9.0.0-post4` |
| V9 Current Phase | `Post-GA Maintenance` |
| V10 Current Phase | `RFC Review / Work Package Decomposition` |
| POC Completion | POC-1~5: ALL KEEP ✅ |

## Working positioning

| Field | Value | Status |
|---|---|---|
| V10 Name | Agent Mesh & Autonomous Ecosystem | PROVISIONAL |
| V10 Objective | Upgrade V9's commercial federation network into a self-organizing, observable, developer-friendly Agent mesh runtime — enabling agents to collaborate autonomously across runtimes, teams, and infrastructure boundaries. | PROVISIONAL |
| Primary Users | Platform operators, agent developers, partner admins, security/compliance owners. | PROVISIONAL |
| Primary Business Loop | Instance discovery → mesh trust → cross-instance task routing → federated execution → trace observability → self-improvement feedback → governance audit → skill SDK lifecycle. | CONFIRMED |
| Architecture Delta from V9 | V10 adds a P2P mesh runtime layer, self-improvement loop, distributed trace observability, TypeScript SDK, and AI governance guard layer above the shipped V9 federation surfaces. | PROVISIONAL |
| Required Customer Scenarios | Multi-instance mesh discovery & task delegation, agent prompt auto-tuning with approval, distributed trace root-cause analysis, SDK-based agent/tool development, prompt injection detection & audit. | CONFIRMED |
| Non-goals | New task runtime, new approval center, new artifact runtime, new skill runtime, new general federation runtime, open marketplace, arbitrary third-party code execution, real payment gateway, native mobile SDKs, full IDE, RLHF, OTel Collector deployment. | CONFIRMED |
| Success Metrics | POC reuse rate ≥ 70%, mesh latency < 2× local, trace overhead < 5%, injection detection FP < 1%, SDK code reduction > 70%, V9 zero regression. | PROVISIONAL |
| Release Philosophy | Evidence-gated, feature-flag-encapsulated, POC-reuse-first, V9-regression-gated. | CONFIRMED |

## V9 / V10 boundary

- `develop/v9` continues as V9 maintenance lane (critical/P0/P1 fixes only).
- `develop/v10` will be created from V9 GA baseline (`v9.0.0-post4`) after activation.
- V10 must not rebuild: Task Runtime, Approval Center, Artifact Runtime, Skill Runtime, Industry Pack Runtime, Federation base, Cost base ledger, Audit/Evidence base infrastructure.
- V10 may add: Mesh discovery & routing, self-improvement loop, trace observability, Agent SDK, injection governance.
- All V10 features default OFF (`mesh.enabled: false`, `selfImprove.enabled: false`, `injectionGuard.enabled: false`, `observability.enabled: false`).
- All V9 E2E tests must pass before any V10 code is merged.

## RFC trace matrix

| RFC requirement | Work package | POC source | Status |
|---|---|---|---|
| Agent Mesh — 发现/路由/执行 | WP1 | POC-1 (KEEP) | mapped |
| Self-Improvement — 调优/审批/回滚 | WP2 | POC-2 (KEEP) | mapped |
| Observability — Trace/Waterfall/Cost | WP3 | POC-3 (KEEP) | mapped |
| Agent SDK — defineTool/defineAgent/Harness | WP4 | POC-4 (KEEP) | mapped |
| Governance — 注入检测/审计/策略 | WP5 | POC-5 (KEEP) | mapped |
| RC/GA Hardening | WP6 | V10-wide hardening | mapped |

## Work packages

### WP1 — Mesh Infrastructure (Discovery / Routing / Communication)

**Objective:** Build P2P Agent Mesh runtime enabling multiple independent AgentHub instances to discover each other, route tasks across boundaries, and exchange verifiable execution evidence — reusing POC-1 code.

**Entry criteria:**
- V10 architecture freeze approved
- `develop/v10` branch created from V9 GA baseline
- POC-1 design docs finalized and reviewed

**Exit criteria:**
- Two AgentHub instances discover each other via mDNS + Config Registry dual mode
- Cross-instance simple task delegation executes end-to-end
- Ed25519-signed evidence exchange verifiable
- End-to-end latency < 2× local execution
- V9 zero regression (all V9 tests pass)

**POC code reuse inventory:**

| Reusable asset | Source | Reuse % |
|---|---|---|
| `FederationService` (1426 lines) — Partner lifecycle, trust review, boundary enforcement | V9 shipped | 100% |
| `AgentRunner` (736 lines) — Execution engine interface unchanged; MeshRouter injected as middleware | V9 shipped | 90% |
| `EventBus` — In-process event hub; MeshTransport bridges remote events | V9 shipped | 100% |
| `SSE Stream` — `GET /api/stream` unchanged | V9 shipped | 100% |
| `AgentPlatformAdapter` — New `mesh-adapter` wrapper for remote calls | POC-1 | 80% |
| `MeshService` — Lifecycle management (start/stop/status/peers) | POC-1 | 90% |
| `MeshRouter` — Middleware pipeline (discovery → routing → auth → transport) | POC-1 | 90% |
| `MeshChannel` — WebSocket connection encapsulation | POC-1 | 85% |
| `MeshAuthService` — Credential issuance/verification via V9 federation | POC-1 | 85% |
| `MeshDiscoveryProvider` — mDNS + Config dual mode | POC-1 | 90% |
| `MeshStore` — In-process node list + connection pool | POC-1 | 90% |
| Mesh wire protocol message types (14 types) | POC-1 | 100% |
| Mesh configuration (`config/mesh.yaml`) | POC-1 | 90% |
| E2E tests (dual-instance, discovery, routing, evidence) | POC-1 | 80% |

**New work:**
- Multi-hop routing (A→B→C relay chain) — beyond POC-1 single-hop
- Health check + auto-reconnect with exponential backoff (POC-1 had 3 max retries)
- Topology broadcast / gossip protocol for mesh state diffusion
- SSE aggregator (single frontend SSE stream subscribing to multiple instances)
- Connection pooling & compression for cross-instance latency optimization
- POC limitations hardening (WSL2/NAT resilience, ping/pong heartbeat)
- Integration tests with WP3 (trace context propagation across mesh)

**Effort estimate:** ~10 days (POC-1 reuse: ~70%, new work: ~30%)

**Dependencies:**
- V9 FederationService (shipped)
- V9 EventBus (shipped)

**Security gate:**
- Cross-instance access denied by default
- All mesh connections require V9 federation credential verification
- Ed25519 evidence signing mandatory for task results
- Feature flag `mesh.enabled: false` ensures zero regression

---

### WP2 — Self-Improvement Runtime (Analysis / Mutation / Approval)

**Objective:** Enable agents to automatically optimize their system prompts based on run outcome feedback, with PAAC approval gates preventing uncontrolled mutations — reusing POC-2 code.

**Entry criteria:**
- WP1 mesh foundation available (for cross-instance self-improvement in later phases)
- POC-2 design docs finalized

**Exit criteria:**
- Every run records outcome (success/fail, token cost, error type) — 100% coverage
- N consecutive failures (N=3 configurable) auto-trigger prompt mutation proposal
- Proposed variants 100% intercepted by PAAC approval gate
- Approved mutation applied + new skill version created in < 5s
- Rollback restores previous version in < 1s
- Regression detector stops mutations when success rate drops > 20%
- V9 zero regression

**POC code reuse inventory:**

| Reusable asset | Source | Reuse % |
|---|---|---|
| `paac-approval-service.ts` (238 lines) — Approval lifecycle + optimistic lock + state machine | V9 shipped | 92% |
| `paac-task-service.ts` (234 lines) — Subtask DAG management | V9 shipped | 85% |
| `paac-event-service.ts` (152 lines) — Immutable event log + outbox | V9 shipped | 92% |
| `skill-service.ts` (260 lines) — CRUD + success tracking + audit | V9 shipped | 69% |
| `run-service.ts` (420 lines) — Full run lifecycle; `checkMutateTrigger` hook insertion point | V9 shipped | 90% |
| `agent-service.ts` (218 lines) — Agent config read/write | V9 shipped | 92% |
| `feedback-service.ts` — User feedback collection | V9 shipped | 90% |
| `SelfImprovementService` — Main orchestrator | POC-2 | 90% |
| `RunOutcomeTracker` — Sliding window failure count | POC-2 | 90% |
| `FailureAnalyzer` — Error pattern analysis (5 categories) | POC-2 | 85% |
| `PromptMutator` — LLM prompt variant generation + diff | POC-2 | 85% |
| `MutationApplicator` — Post-approval skill version creation | POC-2 | 90% |
| `RegressionDetector` — Post-mutation success rate monitoring | POC-2 | 85% |
| `PromptProposalStore` — Proposal persistence | POC-2 | 90% |
| Schema extensions (`agents.selfImprove`, `agent_skills.*`, `prompt_proposals`) | POC-2 | 90% |
| E2E tests (39 tests covering full improvement loop) | POC-2 | 85% |

**New work:**
- Multi-candidate parallel prompt mutation + A/B comparison (POC-2 had single candidate)
- Multi-dimensional quality monitoring (throughput, cost, user rating — beyond success rate)
- Version tree UI (visualize skill evolution history)
- LLM semantic failure analysis (optional strategy beyond error pattern classification)
- Multi-level rollback support (version tree, not just single-level)
- Cross-mesh self-improvement context propagation (WP1 integration)

**Effort estimate:** ~5 days (POC-2 reuse: ~85%, new work: ~15%)

**Dependencies:**
- PAAC approval system (shipped V9)
- Skill service + Run service (shipped V9)

**Security gate:**
- All prompt mutations MUST pass PAAC approval — zero auto-apply
- Cooldown mechanism prevents repeated proposals
- Regression threshold (20% success rate drop) halts further mutations
- Feature flag `selfImprove.enabled: false` ensures zero regression

---

### WP3 — Observability Platform (Trace / Waterfall UI / Alerting)

**Objective:** Embed a lightweight distributed tracing layer in the Agent runtime so every agent run produces a complete trace, developers can perform root-cause analysis via Waterfall Dashboard, and costs are attributed per trace — reusing POC-3 code.

**Entry criteria:**
- WP1 mesh connections available (for cross-instance trace context propagation)
- POC-3 design docs finalized

**Exit criteria:**
- Each run produces complete trace with all 5 span types (agent_run, adapter_call, tool_exec, llm_inference, artifact_write)
- Waterfall chart UI at `/v10/observability` — run list + trace detail view
- Trace overhead < 5% run latency (batch async flush)
- Failed runs analysable from trace alone (error span highlighting + attributes)
- Each trace joins token consumption and cost via `billingCostRecords`
- Traces expire via configurable TTL (default 30 days)
- V9 zero regression

**POC code reuse inventory:**

| Reusable asset | Source | Reuse % |
|---|---|---|
| `EventBus` — In-process event hub, new trace event types | V9 shipped | 100% |
| `SSE /api/stream` — Endpoint + heartbeat unchanged | V9 shipped | 100% |
| `StreamEvent` types — Extended with trace/usage events | V9 shipped | 80% |
| `TraceService` — OTel API semantics, export config | V9 shipped | 30% |
| `agent-runner-execution.ts` — Framework unchanged, trace hook points extended | V9 shipped | 90% |
| `task-event-service.ts` — TaskEvent persistence + CAS lock | V9 shipped | 100% |
| `CostMeter` / `billingCostRecords` — Cost aggregation via runId JOIN | V9 shipped | 90% |
| `SpanBatchProcessor` — Async batch flush (500ms/50 spans) | POC-3 | 90% |
| `TraceRepository` — Drizzle CRUD on `trace_spans` / `traces` | POC-3 | 90% |
| `TraceHooks` — AgentRunner / Adapter hook registration | POC-3 | 85% |
| `ObservabilityService` — Aggregation queries | POC-3 | 85% |
| REST API — `/api/v10/observability/*` | POC-3 | 85% |
| Waterfall UI — `/v10/observability` React components | POC-3 | 80% |
| E2E tests (17 tests covering trace collection, UI, TTL) | POC-3 | 85% |

**New work:**
- Trace context propagation across mesh instances (WP1 integration)
- OpenTelemetry Collector + Jaeger integration (external OTel ecosystem)
- Adaptive sampling strategy (head-based + tail-based sampling)
- Failed-run auto-alerting based on trace error patterns
- Global observability statistics dashboard
- WAL mode + more frequent checkpointing for crash resilience (POC-3 L4 mitigation)
- Cost dashboard view (P2)

**Effort estimate:** ~5 days (POC-3 reuse: ~75%, new work: ~25%)

**Dependencies:**
- WP1 Mesh (for cross-instance trace context propagation)
- V9 TraceService (shipped, 30% reuse)
- V9 EventBus (shipped)

**Security gate:**
- Async batch flush ensures 0 blocking of main execution path
- Configurable TTL prevents unbounded storage growth
- Feature flag `observability.enabled: false` ensures zero performance impact when disabled

---

### WP4 — SDK Package (@agenthub/sdk)

**Objective:** Publish `@agenthub/sdk` TypeScript package providing type-safe tool definitions, declarative agent construction, and local test harness — reducing agent boilerplate by 73% — reusing POC-4 code.

**Entry criteria:**
- POC-4 design docs finalized and reviewed
- Package publishing pipeline determined (internal registry vs public npm)
- Dogfooding candidates identified (at least 1 built-in tool + 1 built-in agent)

**Exit criteria:**
- `defineTool()` with Zod schema → auto JSON Schema compilation, eliminating dual-declaration
- `defineAgent()` declarative agent config — < 50 lines vs 200+ current
- `registerTools()` batch registration compatible with existing ToolRegistry
- `createTestHarness()` local mock conversation testing without full-stack startup
- `testTool()` per-tool unit testing with ToolContext mock
- At least 1 built-in tool + 1 built-in agent rewritten using SDK (dogfooding)
- SDK → ToolDef / CreateAgentArgs 1:1 conversion verified by E2E tests
- V9 zero regression

**POC code reuse inventory:**

| Reusable asset | Source | Reuse % |
|---|---|---|
| `ToolDef` type — Extended with generic parameters, runtime format unchanged | V9 shipped | 90% |
| `ToolRegistry` — Directly reused; SDK tools register here | V9 shipped | 100% |
| `AgentPlatformAdapter` — Interface unchanged | V9 shipped | 100% |
| `AgentService` — SDK calls create/update API | V9 shipped | 100% |
| `MockAdapter` — Reference design pattern | V9 shipped | 80% |
| `AgentRunner` — Interface unchanged | V9 shipped | 100% |
| `defineTool()` — Type-safe tool definition | POC-4 | 95% |
| `defineAgent()` — Declarative agent config | POC-4 | 95% |
| `converter.ts` — SDK type → ToolDef / CreateAgentArgs | POC-4 | 95% |
| `createTestHarness()` / `testTool()` — Local test environment | POC-4 | 90% |
| Package skeleton + tsconfig + build setup | POC-4 | 90% |
| Examples + unit tests | POC-4 | 85% |

**New work:**
- Migrate all 16 built-in tools to SDK (incremental, 2-3 per sprint)
- Rewrite 5 built-in agents using SDK (dogfooding)
- Test Harness live mode productionization (real LLM integration)
- SDK documentation + usage examples + playground
- Schema adapter interface (support yup/io-ts beyond zod)
- npm publish pipeline (internal registry or public)
- SDK versioning + changelog

**Effort estimate:** ~6 days (POC-4 reuse: ~80%, new work: ~20%)

**Dependencies:**
- V9 ToolRegistry (shipped)
- V9 AgentService (shipped)
- V9 AgentPlatformAdapter (shipped)

**Security gate:**
- SDK only assists tool/agent construction — runtime execution unchanged
- All SDK-generated artifacts validated against existing ToolDef/CreateAgentArgs schemas
- Feature flag not needed (SDK is build-time only)

---

### WP5 — Governance Integration (Guard → AgentRunner)

**Objective:** Build real-time AI safety governance layer — prompt injection detection, immutable audit trail, configurable policy engine — integrated into AgentRunner via guard middleware — reusing POC-5 code.

**Entry criteria:**
- POC-5 design docs finalized
- V9 audit-service integration points confirmed

**Exit criteria:**
- Every user message + tool output scanned for injection patterns — 100% coverage
- Detection latency < 10% message processing time (target < 5%)
- Matched content recorded in immutable audit trail (append-only, monotonic eventOrdinal)
- Four configurable modes: `disabled` / `audit-only` / `strict` / `block`
- 56 rules across 7 attack categories with FP rate < 1%
- Audit fields complete: timestamp, agentId, inputHash, detectionResult, policyVersion
- V9 zero regression

**POC code reuse inventory:**

| Reusable asset | Source | Reuse % |
|---|---|---|
| `audit-service.ts` (202 lines) — Audit event persistence, extend entityType | V9 shipped | 100% |
| `control-plane-audit.ts` — Actor/resource/change metadata structure | V9 shipped | 100% |
| `tool-invocation-service.ts` — Tool invocation audit (input hash, risk level) | V9 shipped | 100% |
| `security.ts` — RegExp[] + match function pattern | V9 shipped | 100% |
| `bash-command-approval.ts` — Two-phase approval architecture (hard block + soft approval) | V9 shipped | 90% |
| `autonomy-guard-service.ts` — Risk scoring model reference | V9 shipped | 80% |
| `InjectionGuardService` — Main entry point (scan orchestration + policy + audit) | POC-5 | 90% |
| `RegexDetector` — Regex rule engine (56 rules, 7 categories) | POC-5 | 95% |
| `PolicyEngine` — Four-mode decision engine | POC-5 | 90% |
| `MessageScanner` / `ToolScanner` — Dual scan points as middleware | POC-5 | 90% |
| `InjectionAuditService` — Audit event construction | POC-5 | 90% |
| `CompositeDetector` — Multi-detector combination (AND/OR) | POC-5 | 85% |
| Injection rules JSON (v1.0.0, 7 rule categories) | POC-5 | 95% |
| `MLDetector` — Placeholder interface for Phase 2 | POC-5 | 80% |
| E2E tests (16 tests covering scanning, modes, audit) | POC-5 | 85% |

**New work:**
- Injection rules hot-reload via file watcher (POC-5 L4 mitigation)
- Audit evidence signing + tamper-proof chain (SHA-256 chain signature, ref V9 evidence pattern)
- Encoding/obfuscation detection enhancement (beyond base64/hex/unicode)
- Policy versioning UI + hot-reload dashboard
- ML detector Phase 2 integration (semantic injection detection)
- Compliance dashboard for EU AI Act transparency reports
- False-positive feedback loop (user feedback → rule adjustment)
- Integration tests with AgentRunner + ToolGateway

**Effort estimate:** ~5 days (POC-5 reuse: ~75%, new work: ~25%)

**Dependencies:**
- V9 audit-service (shipped)
- V9 security.ts (shipped)
- V9 bash-command-approval (shipped)
- V9 AgentRunner (shipped) — for middleware insertion points

**Security gate:**
- `disabled` mode = zero overhead, zero behavior change (V9 compatible)
- `block` mode rules only apply to critical/high severity patterns
- Audit records are append-only — no modification path
- Feature flag `injectionGuard.enabled: false` ensures zero regression

---

### WP6 — RC / GA Hardening

**Objective:** Harden all V10 features for RC and GA release — full-chain regression, security audit, performance benchmarks, upgrade/rollback verification, documentation, and release sign-off.

**Entry criteria:**
- WP1–WP5 exit criteria met
- All V10 features feature-flaggable (default OFF)
- Scope frozen

**Exit criteria:**
- Full V9 regression suite passes with all V10 features OFF
- V10 E2E suite passes with V10 features ON
- Performance benchmarks: Mesh < 2× local, Trace < 5% overhead, Injection < 10% message processing
- Security audit: all 5 directions reviewed
- Upgrade/downgrade path verified (V9 → V10 → V9 rollback)
- Documentation: architecture docs, configuration guide, API reference, upgrade guide
- RC tag created → Observation → GA sign-off → Immutable tag published

**POC code reuse inventory:**

| Reusable asset | Source | Reuse % |
|---|---|---|
| V9 CI/CD pipeline | V9 shipped | 90% |
| V9 E2E test framework | V9 shipped | 90% |
| V9 release checklist | V9 shipped | 80% |
| V9 upgrade/rollback verification scripts | V9 shipped | 80% |
| V9 evidence-based release process | V9 shipped | 90% |
| V9 GA tag + immutable release procedure | V9 shipped | 100% |

**New work:**
- V10-specific E2E test suite (covering all 5 directions + cross-direction integration)
- Cross-direction integration tests (Mesh + Trace, Governance + Runner, SDK + all)
- Performance benchmark suite with baselines
- Security audit per direction
- Documentation: architecture doc, configuration guide, API reference, upgrade guide, troubleshooting
- RC release package → RC observation → GA readiness review → GA sign-off
- Post-GA maintenance plan

**Effort estimate:** ~8 days

**Dependencies:**
- WP1–WP5 all completed
- V9 release infrastructure (shipped)

**Security gate:**
- Immutable RC/GA tags — no tag movement after publishing
- All V9 E2E tests must pass before any RC candidate
- V10 feature flags default OFF in RC — staging env only turns them ON
- Performance regression benchmark gates

---

## Planning approval controls

### WP dependency order and allowed parallelism

- Core sequence:
  - WP1 Mesh Infrastructure (foundation for cross-instance features)
  - WP2 Self-Improvement Runtime (parallelizable with WP3/WP4)
  - WP3 Observability Platform (depends on WP1 for cross-mesh trace)
  - WP4 SDK Package (independent — can start earliest)
  - WP5 Governance Integration (can start alongside WP1)
  - WP6 RC/GA Hardening (after all WP1–WP5 completed)

- Allowed parallel design work:
  - WP1 (Mesh) and WP4 (SDK) may be designed simultaneously — no cross-dependency
  - WP2 (Self-Improve) and WP5 (Governance) may be designed simultaneously — both extend AgentRunner via middleware
  - WP3 (Observability) may begin design before WP1 completes, but cross-mesh trace depends on WP1

- Forbidden shortcuts:
  - WP2 may not skip PAAC approval gate
  - WP3 cross-mesh trace may not bypass WP1 mesh channel
  - WP5 may not skip V9 audit-service integration validation
  - WP6 may not start before WP1–WP5 exit criteria met

### WP0 special boundary

- WP0 (Activation & Architecture Freeze) is defined in the V10 RFC, not in this plan.
- This plan's WPs are executable work packages; activation is a separate governance decision.
- Activation exit criteria:
  - RFC approved
  - Scope frozen
  - `develop/v10` created from V9 GA baseline
  - POC decision record finalized (5× KEEP confirmed)
  - V9 reuse boundaries frozen
  - V9 maintenance lane confirmed (`develop/v9`)
  - WP1 implementation readiness reviewed and authorized

### POC code reuse boundary

- V10 must not rebuild:
  - Task Runtime
  - Approval Center
  - Artifact Runtime
  - Skill Runtime
  - Industry Pack Runtime
  - Federation base capabilities
  - Cost base ledger
  - Audit / Evidence base infrastructure
  - AgentRunner
  - AgentPlatformAdapter
  - EventBus
  - ToolRegistry

- V10 may add (reusing POC code):
  - Mesh discovery, routing, channel, auth (POC-1)
  - Self-improvement service, outcome tracker, failure analyzer, prompt mutator (POC-2)
  - Span batch processor, trace repository, trace hooks, waterfall UI (POC-3)
  - defineTool, defineAgent, converter, test harness (POC-4)
  - Injection guard, regex detector, policy engine, scanners (POC-5)

### Security gate inheritance

- The security baseline from RFC review is a hard exit condition for every WP:
  - WP1: Cross-instance access denied by default, Ed25519 evidence signing, V9 credential reuse
  - WP2: PAAC approval gate for all mutations, regression detection threshold, cooldown mechanism
  - WP3: Async non-blocking flush, configurable TTL, no sensitive data in span attributes
  - WP4: Build-time only, no runtime execution change; all SDK output validated against existing schemas
  - WP5: disabled mode = zero overhead, block mode only for critical/high patterns, append-only audit
  - WP6: Full-chain regression, immutable tags, performance benchmarks

### Resources and responsibility

| Role | Responsibility |
|---|---|
| Program Owner | V10 scope, timeline, risk management |
| Architecture Owner | Cross-WP architecture consistency, design review |
| Security Owner | Governance security design, threat model review |
| Runtime Owner | Mesh, Self-Improvement, Trace runtime integrity |
| SDK Owner | Package design, API stability, dogfooding coordination |
| Release Owner | RC/GA pipeline, release evidence, documentation |
| QA Owner | Cross-direction integration testing, regression verification |

### RC / GA path

```
First POC (completed per direction POC)
→ Internal Alpha (WP1–WP5 individual integration)
→ Cross-WP Integration (all 5 directions together)
→ RC Readiness
→ RC
→ Observation
→ GA Readiness
→ GA Sign-off
→ Immutable Tag
→ Post-tag Release Record
```

---

## Scope freeze

### Frozen in scope

1. Agent Mesh — instance discovery, cross-instance task routing, full-duplex communication, trust establishment, evidence signing
2. Self-Improving Agent — run outcome tracking, failure analysis, prompt mutation, PAAC approval gate, skill versioning, regression detection
3. Observability — distributed tracing (5 span types), SQLite persistence, waterfall UI, cost association, TTL-based retention
4. Agent SDK — `@agenthub/sdk` package, `defineTool()` with Zod → JSON Schema, `defineAgent()`, `createTestHarness()`, `registerTools()`
5. AI Governance — injection detection (56 rules, 7 categories), four-mode policy engine, immutable audit trail, dual-scan-point middleware
6. RC/GA Hardening — full-chain regression, security audit, performance benchmarks, documentation, release sign-off

### Frozen out of scope

- Multi-hop mesh routing chain (A→B→C relay) — V10.1
- ML-based injection detection — V10 Phase 2
- OpenTelemetry Collector / Jaeger integration — V10.1
- OTel Collector deployment — POC-3 confirmed SQLite sufficient
- Full RLHF / reinforcement learning loop — POC-2 confirmed sliding window sufficient
- SDK schema adapter (yup/io-ts) — V10.1
- Rich media / real-time (STT/TTS/WebRTC) — V11
- Native mobile SDK — future
- New database engine — Drizzle + SQLite/PostgreSQL continue
- Sandbox-outside direct code execution — existing Sandbox boundary unchanged
- Full IDE — SDK stays lightweight
- V2–V5 runtime removal — legacy compatibility maintained
- Complete compliance dashboard — V10.1

### Freeze baseline

- V10 RFC review closeout
- V10 POC decision record
- V10 master execution plan approval
- V9 maintenance boundary confirmed
- V9 GA baseline validated

---

## Architecture gates

1. V9 maintenance boundary remains locked — no V10 feature backports.
2. All V10 features default OFF (`enabled: false`) — no behavior change when disabled.
3. No duplicate runtime for federation, skills, artifacts, approvals, task execution.
4. POC code is the starting point — each WP documents reuse percentage.
5. Cross-WP integration points must be tested together before RC.
6. The RFC is the authoritative strategy source for all V10 scope decisions.

---

## Review sequence

1. Confirm strategic and scope consistency (RFC ↔ master plan).
2. Complete WP-level implementation readiness reviews.
3. Approve the V10 master plan.
4. Freeze V10 scope.
5. Review activation decision readiness.
6. Reconfirm activation conditions before any implementation authorization.

---

## Risks and exit criteria

### Risks

| # | Risk | Level | Mitigation |
|---|---|---|---|
| R1 | 5 directions parallel development leads to integration conflicts | 🟠 Medium | Phased implementation; cross-WP integration tests before RC |
| R2 | SDK ecosystem adoption insufficient | 🟢 Low | Built-in agent dogfooding first; collect internal feedback before public release |
| R3 | Mesh multi-instance operational complexity | 🟠 Medium | Mesh config templates + health check dashboard |
| R4 | Rapidly changing compliance regulations | 🟠 Medium | Pluggable detector interface + versioned rule sets |
| R5 | SDK adapter bridge complexity (Claude Code / Codex) | 🟠 Medium | Keep existing adapters unchanged; SDK only assists construction |
| R6 | V9 regression from V10 changes | 🔴 High | Feature flags default OFF; full V9 regression suite before any V10 merge |
| R7 | Trace storage growth under high load | 🟠 Medium | Configurable TTL + adaptive sampling (Phase 2) |
| R8 | Injection rule false positives in production | 🟠 Medium | `audit-only` mode for evaluation period; FP feedback loop |

### Exit criteria

- V10 Positioning: CONFIRMED
- V10 Master Plan: APPROVED
- V10 Scope: FROZEN
- Architecture Review: PASS
- V9 Maintenance Boundary: LOCKED
- V9 Baseline Validation: PASS
- V10 POC Decision Record: FINALIZED (all 5 KEEP)
- WP1–WP5 Implementation: COMPLETE
- Cross-WP Integration: PASS
- WP6 RC/GA Hardening: COMPLETE

## Related docs

- [`docs/v10/v10-rfc.md`](./v10-rfc.md)
- [`docs/v10/v10-pre-rfc.md`](./v10-pre-rfc.md)
- [`docs/v10/v10-poc-backlog.md`](./v10-poc-backlog.md)
- [`docs/v10/v10-poc-decision-record.md`](./v10-poc-decision-record.md)
- [`docs/v10/poc-1-design.md`](./poc-1-design.md)
- [`docs/v10/poc-2-design.md`](./poc-2-design.md)
- [`docs/v10/poc-3-design.md`](./poc-3-design.md)
- [`docs/v10/poc-4-design.md`](./poc-4-design.md)
- [`docs/v10/poc-5-design.md`](./poc-5-design.md)
- [`docs/v9/v9-master-execution-plan.md`](../v9/v9-master-execution-plan.md)
