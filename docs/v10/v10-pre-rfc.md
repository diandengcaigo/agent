# AgentHub V10 Pre-RFC

> Strategic input record. The formal RFC will live in `docs/v10/v10-rfc.md`.

## Status

| Field | Value |
|---|---|
| V10 Name | Agent Mesh & Autonomous Ecosystem [PROVISIONAL] |
| 中文定位 | Agent 网格运行时与自主生态平台 [PROVISIONAL] |
| V10 Positioning | Turn the shipped V9 federation and commercial layer into a self-organizing, observable, and developer-friendly agent mesh that spans across runtimes, teams, and infrastructure boundaries. [PROVISIONAL] |
| V10 Objective | Extend V9's cross-organization business network into an autonomous agent ecosystem with mesh runtime, self-improving agents, production observability, developer tooling, and advanced AI governance. [PROVISIONAL] |
| Primary Users | Agent developers, platform operators, enterprise compliance owners, SRE / AIOps teams, and ecosystem partners. [PROVISIONAL] |
| Primary Technical Loop | Developer builds agent → agent registered on mesh → mesh discovers & routes → agent self-improves → operations observes → governance verifies → commercial loop from V9 settles. [CONFIRMED] |
| Major Capability Themes | Agent mesh runtime, autonomous self-improvement, AI observability & operations, agent development platform, AI governance 2.0. [CONFIRMED] |
| Branch Model | No branch creation before activation gates pass. [CONFIRMED] |
| Activation Gates | V10 Positioning confirmed, V10 Master Plan approved, scope frozen, initial OpenSpec classification complete, architecture review pass, V9 maintenance boundary locked, baseline validation pass, and release target governance defined. [CONFIRMED] |
| Candidate OpenSpecs | `docs/v10/v10-openspec-classification-ledger.md` [PROVISIONAL] |
| Dependencies on V9 | V9 GA tag (`v9.0.0`), V9 post-GA maintenance, V9 shipped federation runtime surfaces (capability directory, evidence exchange, metering, settlement), V9 data schema. [CONFIRMED] |
| Explicitly Out of Scope | V9 backports, duplicate V9 runtimes, native mobile SDK, cloud-only infrastructure dependency, new database engines, direct code execution beyond existing sandbox. [CONFIRMED] |

## Known facts

- V9 GA is complete (`v9.0.0` + post-tags `v9.0.0-post1` through `post4`).
- V9 post-GA maintenance is the current active boundary.
- V9 shipped: partner/capability directory, skill evolution & industry packs, execution evidence exchange, usage metering & cost attribution, settlement & reputation, customer validation, RC/GA hardening.
- Post-GA commits have added: capability import governance UI, trust metadata POC, billing ledger persistence, audit control-plane mutations, workspace security hardening, codebase refactoring.
- V10 activation has not started yet.

## Locked statements

- The working V10 positioning is provisional, not final.
- The current V10 intent is to build an autonomous agent mesh and ecosystem layer **above and through** the shipped V9 platform, not to re-open V9 scope.
- V10 must preserve V9 backward compatibility — V9 APIs, schemas, and commercial loops remain unchanged.
- V10 must not duplicate V9 runtimes (federation runtime, billing runtime, evidence runtime).
- The current V10 candidate set is derived from V9 architecture boundaries, shipped user feedback patterns, and post-GA maintenance observations. It is not yet frozen.

## Strategic directions

### Direction A: Agent Mesh Runtime

- **Source anchor**: V9 shared federation boundary + cross-org trust + evidence exchange
- **Focus**: Peer-to-peer agent discovery across mesh nodes, decentralized task routing, federated state synchronization, cross-boundary streaming (SSE 2.0/multi-region), mesh health & topology, auto-healing on node failure, mesh-native identity (did:key or similar)
- **Why V10**: V9 established the **commercial** cross-org boundary; V10 must realize the **technical** distributed runtime that makes that boundary truly operational at scale
- **Risk**: Mesh consensus and state synchronization across heterogeneous deployments is a first-order distributed systems challenge

### Direction B: Self-Improving Agent Ecosystem

- **Source anchor**: V8 self-improvement POC (A4.5), V9 skill evolution, post-GA governance refactoring observations
- **Focus**: Autonomous agent lifecycle — self-tuning prompts, auto-curating tool sets, learning from usage patterns, skill mutation with approval gates, performance regression detection, automatic agent recovery on failure
- **Why V10**: V9 skills are versionable but static; the next step is agents that improve themselves within governance guardrails
- **Risk**: Uncontrolled self-improvement creates unpredictable behavior; governance must be deeply integrated from day one

### Direction C: AI Production Observability & Operations (AIOps)

- **Source anchor**: V9 metering & cost attribution, V9 execution evidence, audit control-plane work
- **Focus**: Agent run traces (distributed tracing across mesh hops), performance dashboards (latency, token burn, success/fail rates), cost optimization recommendations, SLA/SLO tracking, alerting & paging integration, run failure root-cause analysis, capacity planning
- **Why V10**: V9 measured usage and cost; V10 must make the system observable and operable at production scale
- **Risk**: Trace overhead on agent runtime latency is a genuine concern; sampling strategies must be designed upfront

### Direction D: Agent Development Platform (SDK & Toolchain)

- **Source anchor**: V8/V9 openspecs, developer feedback from governance refactoring, agent creation flows
- **Focus**: Agent SDK (TypeScript/Python) with type-safe tool definitions, local test harness, agent simulator (mock multi-agent scenarios), agent CI/CD (test → build → publish on mesh), agent debugger (step-through agent reasoning), agent-to-agent protocol spec (A2A)
- **Why V10**: Every major platform needs a first-class developer experience to attract ecosystem builders. V9 shipped the platform; V10 ships the SDK.
- **Risk**: SDK scope creep into full IDE territory; must stay lightweight and composable

### Direction E: Advanced AI Governance & Compliance 2.0

- **Source anchor**: V9 security baseline, V9 data sovereignty rules, V9 trust & evidence framework, post-GA governance UI
- **Focus**: Model red-teaming harness, adversarial prompt injection testing suite, bias detection in agent decisions, explainability (agent reasoning audit trail), compliance automation (EU AI Act, SOC2 AI, ISO 42001), data leakage prevention across agent boundaries
- **Why V10**: Enterprise adoption demands enterprise-grade governance. V9 built trust boundaries; V10 builds AI-specific compliance tooling.
- **Risk**: Compliance requirements are jurisdiction-specific and rapidly evolving; the framework must be extensible

### Direction F: Rich Media & Real-Time Agent Collaboration

- **Source anchor**: V9 federation, user feedback on IM-only interactions, companion app scaffolding
- **Focus**: Voice agent capabilities (STT/TTS integration), vision agent support (image/video input analysis), real-time streaming agents (WebRTC-based), collaborative whiteboarding/canvas, multi-agent pair programming, live data dashboards as agent output
- **Why V10**: The current agent experience is text-only (IM). Real business value comes from agents that see, hear, and collaborate in real time.
- **Risk**: Real-time streaming and media processing introduces significant infrastructure complexity and cost

## Explicitly out of scope

| Item | Rationale |
|---|---|
| V9 backports | V9 maintenance lane exists; V10 does not reopen V9 scope |
| Duplicate V9 runtimes | V9 federation, billing, evidence runtimes are shipped — V10 may orchestrate but not duplicate |
| Native mobile SDK | Companion app (Capacitor) covers mobile; dedicated SDK is a future concern |
| Cloud-only infrastructure | AgentHub must remain self-hostable on local-first infrastructure (SQLite/Postgres) |
| New database engines | Drizzle + SQLite/Postgres continue; no MongoDB, no vector-native engine |
| Direct code execution beyond sandbox | Existing sandbox + workspace boundaries remain; no agent-triggered arbitrary execution |
| Full IDE | SDK stays lightweight; agent debugging belongs in the platform, not a full editor |
| V2-V5 runtime removal | Legacy compatibility is preserved; no forced migration |

## Technical assumptions & risks

| # | Assumption / Risk | Impact | Mitigation |
|---|---|---|---|
| A1 | V9 federation layer provides sufficient foundation for mesh runtime | High — if false, mesh scope is significantly larger | POC Direction A validates mesh on top of V9 federation before RFC freeze |
| A2 | Current SSE event bus can be extended for multi-region mesh streaming | Medium — SSE is connection-oriented, mesh requires pub/sub | POC Direction A tests SSE 2.0 or drop-in WebSocket/NATS adapter |
| A3 | Self-improving agents remain within governance guardrails | High — uncontrolled mutation breaks trust | POC Direction B must include approval gate as first-class citizen |
| A4 | Observability overhead stays under 5% of agent run latency | Medium — tracing can be expensive | POC Direction C must benchmark overhead before production rollout |
| A5 | Developer SDK adoption will drive ecosystem growth | Low-med — SDK quality is a bet, not a guarantee | POC Direction D targets internal dogfooding first |
| A6 | AI compliance requirements stabilize enough for tooling investment | High — regulation is moving fast | POC Direction E builds extensible framework, not hardcoded compliance |
| A7 | Rich media agents are feasible within self-hosted infrastructure | Medium — GPU/audio processing is resource-intensive | POC Direction F starts with simple TTS/STT, defers video to later |
| A8 | V10 can maintain full backward compatibility with V9 | High — breaking V9 would strand users | All POCs must pass V9 compatibility test suite before merge |

## V9 compatibility strategy

| Concern | Strategy |
|---|---|
| V9 API surface | V10 adds new APIs only. V9 APIs remain unchanged and fully functional. |
| V9 data schema | No existing table modified. New V10 tables extend; old tables continue. |
| V9 commercial loop | Federation, metering, settlement, reputation — untouched. V10 may add new triggers but not alter existing flows. |
| V9 branch model | `develop/v9` continues as maintenance lane. V10 creates `develop/v10` from V9 GA baseline. |
| V9 post-GA maintenance | Critical and P0/P1 fixes continue on `develop/v9`; V10 merges forward from V9 regularly. |
| Upgrade path | V9 → V10 is additive-only. No destructive migrations. Rollback possible by reverting V10 schema additions. |
| Openspec classification | V10 openspecs are a new classification tree rooted at V10, not a fork of V9. V9 openspecs are sealed. |
