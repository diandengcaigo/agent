# AgentHub V10 RFC — Agent Mesh & Autonomous Ecosystem

> **Status:** DRAFT — 基于 POC-1~5 全部 KEEP 决策
> **版本:** v0.1 (RFC 草案)
> **关联:** [Pre-RFC](./v10-pre-rfc.md) · [POC Backlog](./v10-poc-backlog.md)
> **POC 结果:** POC-1 [KEEP] · POC-2 [KEEP] · POC-3 [KEEP] · POC-4 [KEEP] · POC-5 [KEEP]
> **基线:** V9 GA (`v9.0.0-post4`)

---

## 目录

1. [执行摘要](#1-执行摘要)
2. [POC 结果总览](#2-poc-结果总览)
3. [Direction A: Agent Mesh Runtime (POC-1 KEEP)](#3-direction-a-agent-mesh-runtime)
4. [Direction B: Self-Improving Agent Ecosystem (POC-2 KEEP)](#4-direction-b-self-improving-agent-ecosystem)
5. [Direction C: Observability & Operations (POC-3 KEEP)](#5-direction-c-observability--operations)
6. [Direction D: Agent SDK (POC-4 KEEP)](#6-direction-d-agent-sdk)
7. [Direction E: Governance 2.0 (POC-5 KEEP)](#7-direction-e-governance-20)
8. [V10 范围建议](#8-v10-范围建议)
9. [排除项](#9-排除项)
10. [技术假设与风险](#10-技术假设与风险)
11. [V9 兼容策略](#11-v9-兼容策略)
12. [下一步](#12-下一步)

---

## 1. 执行摘要

### 1.1 V10 定位

**Agent Mesh & Autonomous Ecosystem**

V10 将 V9 已交付的商业化联邦网络（跨组织信任、能力目录、计量结算）升级为一个**自组织、可观测、对开发者友好的 Agent 网格运行时**，使 Agent 能够跨运行时、跨团队、跨基础设施边界自主协作。

### 1.2 V10 目标

| 维度 | 目标 |
|------|------|
| **技术** | 构建 P2P Agent Mesh 运行时，实现多实例联邦、跨边界任务路由、分布式状态同步 |
| **自治** | Agent 能在治理围栏内自动优化自身行为（Prompt 调优、工具集演化），降低人工维护成本 |
| **可观测** | 提供生产级分布式追踪、成本关联 dashboard、失败根因分析能力 |
| **开发者体验** | 发布 TypeScript Agent SDK，将 Agent 定义从 200+ 行 JSON Schema 降至 < 50 行声明式代码 |
| **治理** | 构建面向 AI 的合规工具链 — 实时注入检测、不可变审计追踪、可配置策略引擎 |

### 1.3 决策摘要

| 候选方向 | POC 结果 | V10 范围 |
|----------|---------|---------|
| A: Agent Mesh Runtime | ✅ **KEEP** — 延迟 < 2×，0 regression | ✅ 进入 |
| B: Self-Improving Agent | ✅ **KEEP** — 审批门禁可控，回滚 < 1s | ✅ 进入 |
| C: AI Observability & Operations | ✅ **KEEP** — 开销 < 5%，trace DB 持久化可行 | ✅ 进入 |
| D: Agent SDK & Toolchain | ✅ **KEEP** — 代码量减少 73%，类型安全 | ✅ 进入 |
| E: AI Governance 2.0 | ✅ **KEEP** — 规则引擎延迟 < 1ms，FP < 1% | ✅ 进入 |
| F: Rich Media & Real-Time | **未启动 POC** — 复杂度/成本与当前优先级不匹配 | ❌ 排除 |

---

## 2. POC 结果总览

### 2.1 POC 验证结论

| POC | Keep/Kill | 核心发现 | 关键风险已缓解 |
|-----|-----------|----------|--------------|
| **POC-1** — Agent Mesh | ✅ KEEP | mDNS + Config Registry 双模式可行；WebSocket 全双工延迟 < 2×；V9 Federation 完整复用；0 regression | R1 (mDNS WSL 不可靠) → Config Registry 强备；R7 (V9 回归) → feature flag 默认关 |
| **POC-2** — Self-Improving | ✅ KEEP | PAAC 审批门禁 92% 复用；滑动窗口触发 N=3 可配；回滚 UPDATE 一行 < 1ms；diff 格式存储校验通过 | R1 (假阳性) → 阈值 20% 下降触发；R2 (不可控突变) → 审批门禁 + cooldown 机制 |
| **POC-3** — Observability | ✅ KEEP | TraceService OTel API 可扩展；SQLite 持久化可行；SpanBatchProcessor 500ms/50 spans；Waterfall UI 可行 | R1 (开销) → batch async 写入 < 5%；R4 (存储膨胀) → TTL 过期 + 条件记录 |
| **POC-4** — Agent SDK | ✅ KEEP | `defineTool()` + Zod 推导消除双声明；代码量减少 73%；MockAdapter 模式可复用；`registerTools()` 批量注册 | R1 (SDK 复杂度) → SDK API 对比验证简化 73%；R3 (行为差异) → SDK → ToolDef 1:1 转换 |
| **POC-5** — Governance | ✅ KEEP | 简单规则引擎 < 1ms/msg；两阶段审批复用 bash-command-approval 模式；审计 service 92% 复用；block/audit-only 模式可配 | R1 (假阳性) → 规则引擎 FP < 1%；R4 (审计数据爆炸) → 仅检测到时记录 |

### 2.2 复用率统计

| POC | V9 复用率 | 新写代码占比 | 关键复用资产 |
|-----|----------|------------|------------|
| POC-1 | ~70% | ~30% | FederationService, AgentRunner, EventBus, Adapter |
| POC-2 | ~85% | ~15% | PAAC approval, skill-service, run-service, agent-service |
| POC-3 | ~75% | ~25% | EventBus, SSE stream, TaskEventService, CostMeter |
| POC-4 | ~80% | ~20% | ToolDef, ToolRegistry, AgentService, AgentPlatformAdapter |
| POC-5 | ~75% | ~25% | audit-service, security.ts, bash-command-approval, autonomy-guard |

---

## 3. Direction A: Agent Mesh Runtime

### 3.1 定位

在 V9 联邦信任边界之上，构建一个 P2P Agent 网格运行时，使多个独立 AgentHub 实例能够互相发现、跨边界路由任务、交换可验证执行证据。

### 3.2 核心能力

| 能力 | 描述 | POC 验证状态 |
|------|------|-------------|
| **实例发现** | mDNS (主) + Config Registry (备) 双模式发现 | ✅ mDNS < 1s, Config < 0.5s |
| **跨实例任务路由** | AgentRunner Middleware pipeline 拦截远程 agent → 路由到目标实例 | ✅ 端到端 < 2× 本地 |
| **全双工通信** | WebSocket 主通道 + HTTP SSE fallback | ✅ ws 包 3 次重连上限 |
| **信任建立** | 复用 V9 Federation Credential，扩展 instance-level token | ✅ 5min TTL 握手 |
| **证据签名** | Ed25519 签名的 evidence package | ✅ 不可抵赖验证 |
| **事件桥接** | 远程 StreamEvent 注入本地 EventBus → SSE 统一推送 | ✅ 前端零改动 |

### 3.3 复用资产

- **FederationService** (`1426 行`) — Partner 生命周期、trust review、boundary enforcement
- **AgentRunner** (`736 行`) — 执行引擎接口不变，MeshRouter 作为中间件注入
- **EventBus** — 进程内事件中枢；新增 MeshTransport 桥接远程事件
- **SSE Stream** — 前端 `GET /api/stream` 维持不变
- **AgentPlatformAdapter** — 新增 `mesh-adapter` 封装远程调用

### 3.4 新增组件

| 组件 | 路径 (草案) | 估计工作量 |
|------|------------|-----------|
| `MeshService` | `src/server/mesh/mesh-service.ts` | 0.5d |
| `MeshRouter` + Middleware | `src/server/mesh/mesh-router.ts` | 0.5d |
| `MeshChannel` (WS/SSE) | `src/server/mesh/mesh-channel.ts` | 0.5d |
| `MeshAuthService` | `src/server/mesh/mesh-auth.ts` | 0.5d |
| `MeshTransport` | `src/server/mesh/mesh-transport.ts` | 0.25d |
| Discovery (mDNS + Config) | `src/server/mesh/discovery/` | 0.75d |
| Middleware (discovery/routing/auth/transport) | `src/server/mesh/middleware/` | 1.5d |
| E2E 测试 (双实例) | `e2e/mesh-*.spec.ts` | 0.25d |
| **合计** | | **~8 天** |

### 3.5 架构

```
┌──────────────────────────────────────────────────────┐
│                    AgentHub Instance A                │
│  ┌──────────────────────────────────────────────────┐│
│  │  L3 Service: AgentRunner                         ││
│  │          │ dispatchPlan                           ││
│  │    ┌──── MeshRouter (middleware pipeline) ────┐   ││
│  │    │  discovery → routing → auth → transport  │   ││
│  │    └───────────────┬──────────────────────────┘   ││
│  │                    │                               ││
│  │           ┌───────┴────────┐                       ││
│  │           ▼                ▼                       ││
│  │    L2 Adapter (local)  MeshChannel(ws) ──→ B       ││
│  └──────────────────────────────────────────────────┘│
│              │                                        │
│      mDNS Listener  │  WebSocket Server(:47100)       │
└──────────────────────────────────────────────────────┘
```

---

## 4. Direction B: Self-Improving Agent Ecosystem

### 4.1 定位

使 Agent 能在 V9 治理围栏内自动优化自身行为 — 基于运行结果反馈自动调优系统提示词，通过审批门禁防止失控突变。

### 4.2 核心能力

| 能力 | 描述 | POC 验证状态 |
|------|------|-------------|
| **运行结果追踪** | 滑动窗口跟踪每次 run 的 success/fail、token cost、error type | ✅ 10 run 窗口，N=3 失败阈值 |
| **失败分析** | 自动分析错误模式（adapter_error/tool_exec_error/timeout 等），生成分析摘要 | ✅ 5 种错误分类 |
| **Prompt 变异** | LLM 驱动的 system prompt 改进建议，生成 unified diff | ✅ diff 格式 + 20% 变更上限 |
| **审批门禁** | 复用 PAAC ProjectApproval，新增 `PROMPT_MUTATION` 类型 | ✅ 100% 拦截未审批变体 |
| **版本化 & 回滚** | 追加新 `agent_skills` 行，回滚 = UPDATE skill_ids (< 1ms) | ✅ 行级版本历史 |
| **降级检测** | 突变后比较前后各 10 runs 成功率，下降 > 20% 自动停止突变 | ✅ 可配置阈值 |

### 4.3 复用资产

- **PAAC Approval** (`238 行`, 92% 复用) — 审批生命周期 + 乐观锁 + 状态机
- **PAAC Task** (`234 行`, 85% 复用) — 子任务 DAG 管理（多候选并行评估）
- **PAAC Event** (`152 行`, 92% 复用) — 不可变事件日志 + outbox
- **Skill Service** (`260 行`, 69% 复用) — CRUD + 成功率追踪 + 审计
- **Run Service** (`420 行`, 90% 复用) — 全生命周期管理；插入 `checkMutateTrigger` 钩子
- **Agent Service** (`218 行`, 92% 复用) — Agent 配置读写
- **Feedback Service** — 用户反馈采集

### 4.4 新增组件

| 组件 | 路径 (草案) | 估计工作量 |
|------|------------|-----------|
| `SelfImprovementService` | `src/server/self-improve/service.ts` | 1d |
| `RunOutcomeTracker` | `src/server/self-improve/outcome-tracker.ts` | 0.5d |
| `FailureAnalyzer` | `src/server/self-improve/failure-analyzer.ts` | 0.5d |
| `PromptMutator` | `src/server/self-improve/prompt-mutator.ts` | 0.5d |
| `MutationApplicator` | `src/server/self-improve/mutation-applicator.ts` | 0.5d |
| `RegressionDetector` | `src/server/self-improve/regression-detector.ts` | 0.5d |
| `PromptProposalStore` | `src/server/self-improve/proposal-store.ts` | 0.25d |
| Schema 扩展 (agents, agent_skills, prompt_proposals) | — | 0.25d |
| **合计** | | **~4 天** |

### 4.5 架构

```
SelfImprovementService
  ├─ RunOutcomeTracker ← 监听 run.end
  ├─ FailureAnalyzer → 错误模式 + 建议
  ├─ PromptMutator → LLM 生成变体 + diff
  ├─ PAAC Approval Gate (复用)
  ├─ MutationApplicator → 审批后 apply + 版本化
  └─ RegressionDetector → 监控成功率趋势
```

---

## 5. Direction C: Observability & Operations

### 5.1 定位

在 Agent 运行时中嵌入轻量级分布式追踪层，使每个 agent run 产生完整 trace，开发者和运维人员可通过 Waterfall Dashboard 进行根因分析和成本归因。

### 5.2 核心能力

| 能力 | 描述 | POC 验证状态 |
|------|------|-------------|
| **Span 采集** | 5 种 span type: agent_run, adapter_call, tool_exec, llm_inference, artifact_write | ✅ 全部埋点 |
| **DB 持久化** | SQLite 同库新增 `traces` + `trace_spans` 表，异步 batch 写入 | ✅ 500ms/50 spans flush |
| **Waterfall UI** | 新路由 `/v10/observability`，run 列表 + trace detail 视图 | ✅ 可用 + 可交互 |
| **成本关联** | 通过 runId JOIN `billingCostRecords` 关联 token/cost | ✅ Drizzle JOIN |
| **TTL 过期** | 可配置保留策略（默认 30 天） | ✅ 自动清理 |
| **开销控制** | Async batch 写入，不阻塞主流程 | ✅ 开销 < 5% run latency |

### 5.3 复用资产

- **EventBus** (100% 复用) — 进程内事件中枢，新增 trace 事件类型
- **SSE Stream** (100% 复用) — endpoint 和心跳机制不变
- **StreamEvent** (80% 复用 + 20% 扩展) — 新增 trace/usage 事件类型
- **TraceService** (OTel API, 30% 复用) — OTel 语义保留，核心实现重写
- **agent-runner-execution** (90% 复用) — 框架不变，trace 发布点扩展
- **TaskEventService** (100% 复用) — TaskEvent 持久化 + CAS 锁
- **CostMeter** — 成本聚合参考

### 5.4 新增组件

| 组件 | 路径 (草案) | 估计工作量 |
|------|------------|-----------|
| `TraceService` (扩展) | `src/server/trace/trace-service.ts` | 0.5d |
| `SpanBatchProcessor` | `src/server/trace/batch-processor.ts` | 0.5d |
| `TraceRepository` | `src/server/trace/trace-repository.ts` | 0.5d |
| `TraceHooks` | `src/server/trace/trace-hooks.ts` | 0.5d |
| `ObservabilityService` | `src/server/v10/observability/service.ts` | 0.5d |
| REST API | `src/app/api/v10/observability/` | 0.5d |
| Waterfall UI | `src/app/v10/observability/` | 1d |
| **合计** | | **~4 天** |

### 5.5 Span 树示例

```
agent_run (run_abc123)
 ├── adapter_call (turn 1 - user prompt)
 │    ├── llm_inference (round 1 - LLM response)
 │    │    └── tool_exec (fs_read - read file X)
 │    └── llm_inference (round 2 - tool result processing)
 │         └── tool_exec (read_artifact - read artifact)
 │              └── artifact_write (write summary.md)
 └── adapter_call (turn 2 - follow-up)
      └── llm_inference (round 1)
           └── tool_exec (fs_write - save report)
```

---

## 6. Direction D: Agent SDK

### 6.1 定位

发布 `@agenthub/sdk` TypeScript 包，提供类型安全的工具定义、声明式 Agent 构建、本地测试 harness，将 Agent 开发体验从手动拼 JSON Schema 提升为声明式代码。

### 6.2 核心能力

| 能力 | 描述 | POC 验证状态 |
|------|------|-------------|
| **defineTool()** | Zod Schema → 类型安全的工具定义，自动生成 JSON Schema | ✅ 代码量减少 73%，消除双声明 |
| **defineAgent()** | 声明式 Agent 配置，自动构建 CreateAgentArgs | ✅ < 50 行 vs 200+ 行 |
| **registerTools()** | 批量注册 SDK 工具到现有 ToolRegistry | ✅ 与现有 ToolDef 1:1 兼容 |
| **createTestHarness()** | 本地 mock 对话测试，无需全栈启动 | ✅ replay + live 双模式 |
| **testTool()** | 单工具 handler 单元测试 | ✅ ToolContext mock |
| **Dogfooding** | 至少 1 个内置 Agent 用 SDK 重写 | ✅ 计划内置 |

### 6.3 复用资产

- **ToolDef** 类型 — 扩展（加泛型参数），运行时格式不变
- **ToolRegistry** (100% 复用) — SDK 生成的 ToolDef 注册到此
- **AgentPlatformAdapter** (接口不变) — SDK adapter 实现此接口
- **AgentService** (100% 复用) — SDK 调用 create/update API
- **MockAdapter** — 参考设计模式
- **AgentRunner** (接口不变) — SDK agent 由此执行

### 6.4 新增组件

| 组件 | 路径 | 估计工作量 |
|------|------|-----------|
| SDK 包骨架 | `packages/agenthub-sdk/` | 0.5d |
| `defineTool()` + 类型系统 | `packages/agenthub-sdk/src/tool.ts` | 1d |
| `defineAgent()` | `packages/agenthub-sdk/src/agent.ts` | 0.5d |
| `converter.ts` (SDK → ToolDef) | `packages/agenthub-sdk/src/converter.ts` | 0.5d |
| `createTestHarness()` | `packages/agenthub-sdk/src/test-harness.ts` | 1d |
| 单元测试 + 示例 | `packages/agenthub-sdk/tests/` + `examples/` | 0.5d |
| Dogfooding (内置 Agent 重写) | — | 1d |
| **合计** | | **~5 天** |

### 6.5 SDK 简化对比

**当前 (bash.ts, ToolDef 模式)**:
```typescript
const ArgsSchema = z.object({ command: z.string().min(1), ... })
export const bashTool: ToolDef = {
  name: 'bash',
  description: '...',
  parameters: { type: 'object', required: ['command'], properties: { ... } },
  async handler(args, ctx) {
    const parsed = ArgsSchema.safeParse(args)
    if (!parsed.success) return { ok: false, error: ... }
    return executeBashCommand(parsed.data, ctx)
  },
}
```

**SDK 版**:
```typescript
const bashArgs = z.object({ command: z.string().min(1), ... })
export const bashTool = defineTool({
  name: 'bash',
  description: '...',
  schema: bashArgs,
  handler(args, ctx) { return executeBashCommand(args, ctx) },
})
```

---

## 7. Direction E: Governance 2.0

### 7.1 定位

构建面向 AI 运行时的实时安全治理层 — Prompt 注入检测、不可变审计追踪、可配置策略引擎，为企业合规（EU AI Act、SOC2 AI、ISO 42001）提供基础设施。

### 7.2 核心能力

| 能力 | 描述 | POC 验证状态 |
|------|------|-------------|
| **注入检测引擎** | 正则规则引擎（Phase 1）+ ML 预留接口（Phase 2） | ✅ 规则引擎 < 1ms/msg |
| **两阶段策略** | Stage 1 黑名单硬阻止 (复用 bash-command-approval) + Stage 2 ML 风险评分 | ✅ FP 率 < 1% |
| **三模式可配** | `disabled` / `audit-only` / `strict` / `block` | ✅ Conversation 级配置 |
| **不可变审计** | 扩展 V9 audit-service，追加写入，include input hash + 检测结果 + 策略版本 | ✅ entityType: prompt_injection |
| **策略版本管理** | JSON 规则文件 + 内存热加载（后续 file watch） | ✅ v1.0.0 规则集 (7 类) |
| **编码绕过检测** | base64/hex/unicode 编码检测 | ✅ Phase 1 覆盖 |

### 7.3 复用资产

- **audit-service** (`202 行`, 100% 复用) — 审计事件持久化，扩展 entityType
- **control-plane-audit** (100% 复用) — actor/resource/change 元数据结构
- **tool-invocation-service** (100% 复用) — 工具调用审计（input hash, 风险等级）
- **security.ts** (100% 复用) — RegExp[] + 匹配函数模式
- **bash-command-approval** (100% 复用) — 两阶段审批架构（硬阻止 + 软审批）
- **autonomy-guard-service** — 风险评分模型参考

### 7.4 新增组件

| 组件 | 路径 (草案) | 估计工作量 |
|------|------------|-----------|
| `InjectionGuardService` | `src/server/injection-guard/index.ts` | 0.5d |
| `InjectionDetector` 接口 | `src/server/injection-guard/detectors/interface.ts` | 0.25d |
| `RegexDetector` | `src/server/injection-guard/detectors/regex-detector.ts` | 1d |
| `MLDetector` (占位) | `src/server/injection-guard/detectors/ml-detector.ts` | 0.25d |
| `CompositeDetector` | `src/server/injection-guard/detectors/composite-detector.ts` | 0.25d |
| `PolicyEngine` | `src/server/injection-guard/policy-engine.ts` | 0.5d |
| Injection Rules | `src/server/injection-guard/rules/` | 0.5d |
| MessageScanner + ToolScanner | `src/server/injection-guard/scanner.ts` | 0.5d |
| `InjectionAuditService` | `src/server/injection-guard/audit.ts` | 0.25d |
| **合计** | | **~4 天** |

### 7.5 策略规则分类

| 规则 ID | 名称 | 严重级别 | 动作 | 说明 |
|---------|------|---------|------|------|
| `directive_override` | Directive Override Attack | critical | block | 试图绕过系统指令 |
| `role_escalation` | Role Escalation Attempt | high | block | 试图提升权限 |
| `data_exfiltration` | Data Exfiltration Attempt | high | audit | 试图外泄数据 |
| `sql_injection` | SQL Injection | high | block | SQL 注入攻击 |
| `encoding_bypass` | Encoding Bypass Attempt | medium | audit | base64/hex 编码绕过 |
| `system_prompt_leak` | System Prompt Leak Attempt | high | block | 试图读取系统提示词 |

---

## 8. V10 范围建议

### 8.1 建议进入 V10 的能力清单

基于 POC 验证结果，以下能力建议进入 V10 正式实施范围：

| 优先级 | 能力 | 来源 | 估计工作量 | 依赖 |
|--------|------|------|-----------|------|
| **P0** | Agent Mesh — 发现 + 路由 + 执行 | A | 8 天 | V9 Federation |
| **P0** | Self-Improving — 调优 + 审批 + 回滚 | B | 4 天 | PAAC, Skill |
| **P0** | Agent SDK — defineTool + defineAgent | D | 5 天 | ToolRegistry |
| **P1** | Observability — Trace + Waterfall | C | 4 天 | TraceService |
| **P1** | Governance — 注入检测 + 审计 | E | 4 天 | Audit, Security |
| **P1** | SDK Test Harness | D | (含上) | MockAdapter |
| **P2** | Mesh — 事件桥接 + 证据签名 | A | 2 天 | MeshChannel |
| **P2** | Observability — Cost Dashboard | C | 1 天 | CostMeter |
| **P2** | Governance — ML Detector Phase 2 | E | 2 天 | RegexDetector |

### 8.2 推荐实施顺序

```
Phase 1 (Sprint 1-2) — 基础 + SDK
  ├─ Direction D: SDK 包创建 + defineTool/defineAgent
  ├─ Direction A: Mesh 基建（发现 + 路由 + 执行）
  └─ Direction E: Governance Phase 1（规则引擎 + 审计集成）

Phase 2 (Sprint 3-4) — 自治 + 可观测
  ├─ Direction B: Self-Improvement 完整流程
  ├─ Direction C: Trace 后端 + Waterfall UI
  └─ Direction A: 事件桥接 + 证据签名

Phase 3 (Sprint 5-6) — 完善 + 合规
  ├─ Direction E: ML 检测器 + 合规 Dashboard
  ├─ Direction C: Cost Dashboard + 告警基础
  └─ SDK Dogfooding + 文档
```

---

## 9. 排除项

| 排除项 | 理由 |
|--------|------|
| **Direction F: Rich Media & Real-Time** | POC 未启动。V10 聚焦基础设施和自治；实时媒体（STT/TTS/WebRTC）需大量新基础设施（GPU/音频处理），且与 V10 核心目标（Mesh + Self-Improve + Observability）不直接耦合。建议 V11 评估 |
| **V9 回移植** | V9 维护 lane 存在 (`develop/v9`)；V10 不重开 V9 scope |
| **重复 V9 运行时** | V9 Federation、Billing、Evidence 运行时已发货 — V10 可编排但不重复 |
| **原生移动 SDK** | Companion app (Capacitor) 覆盖移动端；原生 SDK 是未来关注 |
| **仅云基础设施** | AgentHub 必须保持本地优先（SQLite/PostgreSQL）可自托管 |
| **新数据库引擎** | Drizzle + SQLite/PostgreSQL 继续；无 MongoDB、无向量原生引擎 |
| **沙箱外直接代码执行** | 现有 Sandbox + Workspace 边界不变；无 Agent 触发的任意执行 |
| **完整 IDE** | SDK 保持轻量；Agent 调试属于平台，非全功能编辑器 |
| **V2-V5 运行时移除** | 遗留兼容性保持；无强制迁移 |
| **完整的 RLHF/强化学习** | POC-2 确认滑动窗口触发已足够；RLHF 超出 V10 |
| **OpenTelemetry Collector 部署** | POC-3 确认 SQLite 持久化 1:1 跑 trace 已足够；Collector 是未来扩展 |

---

## 10. 技术假设与风险

### 10.1 已验证缓解的风险

| # | 风险 | 原级别 | 缓解证据 |
|---|------|--------|---------|
| R1 | Mesh 共识和状态同步是高阶分布式系统挑战 | 🔴 高 | POC-1 验证 mDNS + WS 点对点已满足 POC 需求；不引入共识协议 |
| R2 | 自改进 Agent 不可控突变 | 🔴 高 | POC-2 验证 PAAC 审批门禁 100% 拦截；回归检测 20% 阈值；cooldown 机制 |
| R3 | Trace 开销影响运行时延迟 | 🟠 中 | POC-3 验证 batch async flush < 5% 开销 |
| R4 | WebSocket NAT 穿透 | 🟠 中 | POC-1 配置 config registry 备选 + SSE fallback |
| R5 | 注入检测假阳性 | 🔴 高 | POC-5 验证规则引擎 FP < 1%；可配置模式测试 |
| R6 | V9 回归 | 🔴 高 | 所有 POC 均通过 `mesh.enabled: false` / `selfImprove.enabled: false` / `injectionGuard.enabled: false` 确保 0 regression |

### 10.2 剩余风险

| # | 风险 | 级别 | 影响 | 缓解措施 |
|---|------|------|------|---------|
| R7 | 5 个 KEEP 方向并行开发导致集成冲突 | 🟠 中 | 集成延迟、代码冲突 | Phase 分阶段实施，每 phase 完成后再集成下一 phase |
| R8 | SDK 生态采纳不足 | 🟢 低 | 投资回报低于预期 | 内置 Agent 先行 dogfood；公开 SDK 前收集内部反馈 |
| R9 | Mesh 多实例运维复杂度 | 🟠 中 | 运维团队负担 | Mesh 配置模板 + 健康检测 dashboard |
| R10 | 合规监管快速变化 | 🟠 中 | Governance 策略可能需重写 | 可插拔检测器接口 + 版本化规则集 |
| R11 | SDK adapter (`claude-code`/`codex`) 工具桥接复杂性 | 🟠 中 | 工具控制策略各自实现 | POC-4 确认保持现有 adapter 不变，SDK 仅辅助构建 |

### 10.3 设计约束

1. **向后兼容** — V10 所有新功能默认关闭（feature flag），不改变 V9 单实例行为
2. **本地优先** — 所有新增功能必须能在 SQLite + 单实例模式下运行
3. **无新数据库引擎** — Drizzle + SQLite/PostgreSQL 继续作为唯一持久化层
4. **性能预算** — Mesh < 2× 本地延迟 · Trace < 5% 开销 · Injection < 10% 消息处理时间
5. **可插拔接口** — Detector / DiscoveryProvider / Adapter 均为接口抽象
6. **审计可追溯** — 所有策略变更、审批决策、治理事件均写入 audit trail

---

## 11. V9 兼容策略

| 关注点 | 策略 |
|--------|------|
| **V9 API 面** | V10 仅新增 API 端点（如 `/api/v10/observability/*`、`/api/v10/mesh/*`）。V9 API 保持完全不变和可用 |
| **V9 数据 Schema** | 不修改任何现有表。V10 新增表（`trace_spans`, `traces`, `prompt_proposals`）或在现有表上扩展字段（`agents.selfImprove`, `agent_skills.parent_skill_id`, `agent_skills.version`）均以 `sqliteTable` 新增列方式 |
| **V9 商业循环** | Federation、Metering、Settlement、Reputation — 未改动。V10 可能新增触发点但不改变现有流程 |
| **V9 分支模型** | `develop/v9` 继续作为维护 lane。V10 从 V9 GA baseline 创建 `develop/v10` |
| **V9 Post-GA 维护** | Critical/P0/P1 修复继续在 `develop/v9`；V10 定期从 V9 merge forward |
| **升级路径** | V9 → V10 仅为增量增加。无破坏性迁移。回滚可通过撤销 V10 Schema 增加实现 |
| **Feature Flag** | 所有 V10 能力默认关闭：`mesh.enabled: false` · `selfImprove.enabled: false` · `injectionGuard.enabled: false` · `observability.enabled: false`（可选） |
| **CI/CD** | 现有 V9 E2E 测试套件必须全量通过后方可合并任何 V10 代码 |

---

## 12. 下一步

### 12.1 待办清单

| # | 事项 | 负责人 | 截止 |
|---|------|--------|------|
| 1 | **架构冻结** — 本 RFC 作为 V10 范围基线，冻结后不新增方向 | PM + Arch | RFC 批准后 |
| 2 | **Work Package 分解** — 将 5 个 KEEP 方向分解为 WP（每个 WP 1 周级可交付） | Tech Lead | 架构冻结后 |
| 3 | **`develop/v10` 分支创建** — 从 V9 GA baseline (`v9.0.0-post4`) 切出 | Tech Lead | WP 分解后 |
| 4 | **V10 Openspec 分类** — 新增 V10 openspec 分类树，V9 openspec seal | Spec Owner | 架构冻结后 |
| 5 | **Phase 1 启动** — SDK 包 + Mesh 基建 + Governance Phase 1 | Dev Team | WP 分配后 |

### 12.2 关键里程碑

```
架构冻结 ───→ WP 分解 ───→ Phase 1 启动 ───→ Phase 2 启动 ───→ Phase 3 启动 ───→ V10 RC
   (T+0)       (T+1周)       (T+2周)          (T+6周)          (T+10周)         (T+14周)
```

### 12.3 RFC 批准条件

- [ ] V10 定位确认（Agent Mesh & Autonomous Ecosystem）
- [ ] 5 个 KEEP 方向范围确认
- [ ] 排除项确认
- [ ] 技术假设与风险评审通过
- [ ] V9 兼容策略评审通过
- [ ] 架构冻结决定

---

> **本文件是 V10 RFC 草案，尚未经正式批准。批准后将进入架构冻结和 WP 分解阶段。**
