# AgentHub V10 POC Backlog

> POC validation must complete before V10 architecture freeze. Each POC has a keep / kill decision gate.

## Priority-ordered POC list

---

### POC-1: Agent Mesh — Peer-to-Peer Runtime Federation ⭐ HIGH

| Field | Value |
|---|---|
| **Objective** | Validate that two independent AgentHub instances (separate hosts, separate V9 deployments) can discover each other, route a task across the mesh boundary, exchange execution evidence, and return results — all within the existing V9 federation trust boundary. |
| **Source direction** | Direction A — Agent Mesh Runtime |
| **Reuse plan** | Leverage V9 federation layer (partner onboarding, evidence exchange, credential boundary). Extend V9's SSE event bus for cross-instance streaming. Reuse V9's existing `AgentRunner` and `Adapter` interfaces unchanged — add mesh-aware routing middleware. |
| **Success criteria** | 1. Instance A discovers Instance B via mDNS or config-based registry |
| 2. Instance A delegates a simple agent task (e.g. "read file X and summarize") to Instance B |
| 3. Instance B executes within its own sandbox, returns artifact + evidence |
| 4. Instance A receives evidence verifiably (signature or attestation) |
| 5. End-to-end latency < 2× local-only execution |
| 6. Full backward compatibility with V9 single-instance operation |
| **Failure / exit conditions** | 1. Cross-instance latency exceeds 5× local execution |
| 2. Cannot maintain state consistency across mesh nodes |
| 3. Mesh identity / trust bootstrap takes more than 30 seconds |
| 4. Existing V9 federation test suite regresses |
| **Estimated effort** | 2-3 sprints (WP-level) |
| **Dependencies** | V9 federation runtime (shipped), V9 evidence exchange (shipped), V9 credential boundary (shipped) |

---

### POC-2: Self-Improving Agent — Prompt Auto-Tuning with Approval Gate ⭐ HIGH

| Field | Value |
|---|---|
| **Objective** | Validate that an agent can automatically tune its own system prompt based on run outcome feedback, within a governance approval gate that prevents uncontrolled mutation. |
| **Source direction** | Direction B — Self-Improving Agent Ecosystem |
| **Reuse plan** | Leverage V9 skill versioning for prompt snapshots. Reuse V9 evidence exchange for outcome feedback. Reuse existing approval gate architecture (from V9 PAAC stage-gate). Build on V9's agent schema (agent skills, project memories). |
| **Success criteria** | 1. Agent records run outcome (success/fail, token cost, user rating) per invocation |
| 2. Agent proposes a prompt variant (diff from current) after N failed runs |
| 3. Proposed variant is held in an approval gate — not auto-applied |
| 4. Human (or policy) approves → prompt updates and a new skill version is created |
| 5. Rollback restores previous prompt version in < 1 second |
| 6. Regressions are automatically detected and halt further mutation |
| **Failure / exit conditions** | 1. Approval gate adds > 5 minutes to the improvement cycle |
| 2. Prompt variant quality is indistinguishable from random |
| 3. Rollback is unreliable |
| 4. Agent behavior becomes non-deterministic across identical inputs |
| **Estimated effort** | 2-3 sprints |
| **Dependencies** | V9 skill versioning (shipped), V9 approval gate (shipped), V9 evidence exchange (shipped) |

---

### POC-3: Agent Observability — Distributed Trace + Run Dashboard ⭐ MEDIUM

| Field | Value |
|---|---|
| **Objective** | Validate that a lightweight distributed tracing layer can be added to the agent runtime without introducing more than 5% latency overhead, and that the resulting traces enable meaningful root-cause analysis in a single pane of glass. |
| **Source direction** | Direction C — AI Production Observability & Operations |
| **Reuse plan** | Reuse V9 metering data pipeline for cost/usage dimensions. Reuse V9 execution evidence for run outcome correlation. Reuse existing SSE event bus as a trace event collector. Extend V9 `/usage/summary` API. |
| **Success criteria** | 1. Each agent run produces a trace (spans: adapter call, tool exec, LLM inference, artifact write) |
| 2. Traces are visualized in a new Observability tab (waterfall chart + metrics) |
| 3. Trace overhead measured at < 5% of total run latency |
| 4. Failed runs can be root-caused from the trace alone (no log hunting) |
| 5. Token burn and cost are correlated per-trace |
| 6. Traces are TTL-expired per configurable retention policy |
| **Failure / exit conditions** | 1. Trace overhead exceeds 10% of run latency |
| 2. Trace storage grows faster than 2× run data |
| 3. Trace visualization is unusable for runs > 100 spans |
| 4. Cannot correlate traces with V9 cost attribution records |
| **Estimated effort** | 2 sprints |
| **Dependencies** | V9 usage metering (shipped), V9 event bus (shipped), V9 evidence exchange (shipped) |

---

### POC-4: Agent SDK — Type-Safe Tool Definition + Local Test Harness ⭐ MEDIUM

| Field | Value |
|---|---|
| **Objective** | Validate that a lightweight TypeScript SDK for defining agents and tools — with type-safe tool schemas and a local test harness — meaningfully improves the developer experience over raw schema definition, and integrates cleanly with the existing AgentHub agent registration flow. |
| **Source direction** | Direction D — Agent Development Platform |
| **Reuse plan** | Reuse V9 agent schema and registration API. Reuse V9 tool registry patterns. Reuse V9 artifact system for test output. Leverage V9 mock adapter pattern for the test harness. |
| **Success criteria** | 1. A new agent can be defined in < 50 lines of SDK code (vs. 200+ lines of raw JSON schema today) |
| 2. SDK validates tool schemas at compile time (TypeScript generics) |
| 3. Local test harness can run a mock agent conversation without starting the full AgentHub stack |
| 4. Test output includes per-tool invocation log and token estimate |
| 5. SDK-generated agent registers correctly via existing V9 API |
| 6. Dogfooding: at least 1 built-in agent is rewritten using the SDK |
| **Failure / exit conditions** | 1. SDK API is more complex than the raw schema it replaces |
| 2. Test harness cannot simulate tool execution outcomes |
| 3. SDK-generated agents behave differently from hand-crafted ones |
| 4. SDK adds a build step that breaks the existing `pnpm dev` workflow |
| **Estimated effort** | 2-3 sprints |
| **Dependencies** | V9 agent registration API (shipped), V9 tool registry (shipped), V9 mock adapter (shipped) |

---

### POC-5: AI Governance — Prompt Injection Detection & Audit Trail ⭐ LOW-MEDIUM

| Field | Value |
|---|---|
| **Objective** | Validate that a real-time prompt injection detection layer can be added to the agent runtime with < 10% latency overhead, and that the detection results feed into an immutable audit trail that satisfies EU AI Act transparency requirements. |
| **Source direction** | Direction E — Advanced AI Governance & Compliance |
| **Reuse plan** | Reuse V9 audit service for trail persistence. Reuse V9 evidence authenticity/anti-tamper pattern. Reuse V9 security baseline (credential isolation, data sovereignty). Extend V9 `/audit` API. |
| **Success criteria** | 1. Agent runtime scans every user message + tool output for prompt injection patterns |
| 2. Detection adds < 10% latency to message processing |
| 3. Flagged content is logged to an immutable audit trail (append-only, signed) |
| 4. Agents can be configured with strict/block mode (block flagged input) or audit-only mode |
| 5. False positive rate < 1% on a held-out test set |
| 6. Audit trail includes: timestamp, agent ID, input hash, detection result, policy version |
| **Failure / exit conditions** | 1. Detection latency exceeds 20% of message processing |
| 2. False positive rate exceeds 5% |
| 3. Immutable audit trail can be tampered with through the application layer |
| 4. Detection is trivially bypassed with encoding/obfuscation |
| **Estimated effort** | 2 sprints |
| **Dependencies** | V9 audit service (shipped), V9 security baseline (shipped), V9 evidence framework (shipped) |

---

## Decision rules

1. **Each POC** must produce a keep / kill recommendation before V10 architecture freeze.
2. **POC-1 and POC-2** are HIGH priority — they validate the two highest-risk directions (mesh runtime, self-improvement).
3. **POC-3** is MEDIUM priority — observability is valuable but can be deferred if trace overhead proves unacceptable.
4. **POC-4** is MEDIUM priority — SDK is strategically important but does not block other directions.
5. **POC-5** is LOW-MEDIUM priority — governance is critical for enterprise but can build on V9's existing security baseline.
6. **Kill decision** on any POC removes its corresponding strategic direction from V10 scope. No direction proceeds without POC validation.
7. **No POC authorizes implementation** beyond the POC scope. Feature-level implementation waits for scope freeze.
