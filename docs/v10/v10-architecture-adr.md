# V10 架构决策记录 (Architecture Decision Records)

> **状态:** 已批准 (Approved)
> **版本:** v1.0
> **批准日期:** 2026-07-18
> **基线:** V9 GA — `v9.0.0-post4` (`fa3bf22b71ca78ab229ded628a29e7aa88822bdc`)
> **关联:** [V10 RFC](./v10-rfc.md) · [V10 POC Decision Record](./v10-poc-decision-record.md) · [V10 Scope Freeze](./v10-scope-freeze.md)

---

## ADR-001: Mesh Runtime 架构 — P2P 发现/路由/执行

### 状态

✅ **已采纳** (Adopted)

### 上下文

V9 实现了商业化联邦网络——跨组织信任建立、能力目录、证据交换、计量结算。但 V9 的 Agent 执行是**单实例中心化**的：一个 AgentHub 实例只能运行其本地注册的 Agent，无法跨实例发现、委托和执行任务。

POC-1 验证了两个独立 AgentHub 实例可以通过 mDNS + Config Registry 双模式发现彼此，在 V9 联邦信任边界内完成跨实例任务委托，端到端延迟 < 2× 本地执行，V9 零回归。

### 决策

采用 **Middleware Pipeline 模式**构建 Mesh 运行时，MeshRouter 作为 AgentRunner 的中间件链注入，而非修改 AgentRunner 本身。

#### 架构模式

```
AgentRunner
  └── dispatchPlan()
        └── MeshRouter (middleware pipeline)
              ├── DiscoveryMiddleware  — 查找目标实例
              ├── RoutingMiddleware   — 选择路由策略
              ├── AuthMiddleware      — 实例凭证交换
              └── TransportMiddleware — WebSocket/SSE 传输
                    └── MeshChannel (ws://peer:47100)
                          └── 目标实例 Adapter 执行
```

#### 具体决策项

| # | 决策 | 选项 | 选择理由 |
|---|------|------|---------|
| 1 | 发现协议双模式 | mDNS (主) + Config Registry (备) | mDNS < 1s 零配置，Config Registry 作为 WSL/NAT 环境强备 |
| 2 | 传输主协议 | WebSocket 全双工 | 低延迟、双向流、AgentHub 内置 WS Server 可用 |
| 3 | 传输回退协议 | HTTP SSE | WS 连接失败时自动降级，前端 SSE 流零改动 |
| 4 | 信任建立 | 复用 V9 Federation Credential + instance-level token (5min TTL) | 无需额外 PKI 基础设施 |
| 5 | 证据签名 | Ed25519 | 轻量、不可抵赖、POC 验证性能达标 |
| 6 | 连接恢复 | 指数退避重连 (无限) | POC L4 局限性修正 — 替代原 3 次上限 |
| 7 | 路由拓扑 | 一跳委托 (A→B)，后续支持多跳 | V10 初始版本控制范围，多跳路由为后续 WP |

### 后果

**正面:**
- AgentRunner 零改动——V9 执行流程完全不受影响
- 新增组件可通过 feature flag (`mesh.enabled: false`) 完全关闭
- 中间件链可独立测试、独立扩展（如未来加入压缩、加密中间件）
- POC 已验证 1.6× 延迟——在 2× 预算内

**负面:**
- mDNS 依赖多播——跨 VPC/云环境需 Config Registry 回退
- 一跳委托限制复杂编排场景（A→B→C 需等待 V10 后续 WP）
- 多实例运维复杂度增加（健康监控、拓扑管理）

### 理由

Middleware Pipeline 模式是 Agent 行业的最佳实践（LangGraph、CrewAI 均采用类似模式），且与 V9 现有 AgentRunner 架构天然兼容——只需注册一个新中间件，无需重构执行核心。POC-1 的 18 个测试全部通过、零回归验证了此决策的低风险特性。

---

## ADR-002: Self-Improvement 架构 — 失败分析/变异/审批

### 状态

✅ **已采纳** (Adopted)

### 上下文

V9 的 Agent 技能是可版本化的但**静态的**——Skill 定义后不会自动演化。人工运营团队需要手动分析失败模式、调整 Prompt、重新部署。随着 Agent 规模增长（100+ Agent），此模式不可持续。

POC-2 验证了 Agent 可基于运行结果反馈自动调优 system prompt，使用滑动窗口触发 + PAAC 审批门禁 + diff 格式变体存储 + 单行 UPDATE 回滚，全部 39 测试通过。

### 决策

采用 **Event-Driven Pipeline 架构**，SelfImprovementService 监听 `run.end` 事件，经过分析→变异→审批→应用四个阶段。

#### 架构模式

```
EventBus (run.end event)
  │
  └── SelfImprovementService
        ├── RunOutcomeTracker    —— 滑动窗口 (N=3 失败可配)
        ├── FailureAnalyzer      —— 错误模式分类 (5 种)
        ├── PromptMutator        —— LLM 生成 diff (≤20% 变更)
        ├── PAAC Approval Gate   —— 复用 V9 PAAC，新增 PROMPT_MUTATION 类型
        ├── MutationApplicator   —— 审批后 UPDATE agent_skills
        └── RegressionDetector   —— 突变后监控成功率 (阈值 20%)
```

#### 具体决策项

| # | 决策 | 选项 | 选择理由 |
|---|------|------|---------|
| 1 | 触发机制 | 滑动窗口失败计数 (默认 N=3) | 简单可靠、POC 验证零误触发；避免基于时间的复杂调度 |
| 2 | 变体存储格式 | Unified diff | 人类可读、版本对比清晰、存储高效 |
| 3 | 变更上限 | 20% 原始 Prompt 行数 | 防止 LLM "重写整条 Prompt" 导致不可控突变 |
| 4 | 审批门禁 | 复用 PAAC (ProjectApproval) + 新类型 `PROMPT_MUTATION` | PAAC 92% 复用率，避免开发独立审批系统 |
| 5 | 版本回滚 | 行级版本 (`agent_skills` 追加 + UPDATE < 1ms) | 不回滚整个 skill——只回滚 system prompt |
| 6 | 降级检测 | 前后各 10 runs 成功率对比，下降 > 20% 自动停止 | 防止劣化变体持续运行 |
| 7 | cooldown | 突变批准后 1 小时冷却期 | 防止高频突变导致系统不稳定 |

### 后果

**正面:**
- PAAC 92% 复用——无需重写审批基础设施
- 回滚 < 1ms ——生产事故影响面极小
- 所有自改进操作经过审批门禁——完全可控
- 降级检测形成负反馈闭环——系统自动收敛到稳定策略

**负面:**
- 失败分析仅基于错误类型——无语义分析（L1 局限性）
- 一次只产生一个变体候选——错过更优方案（L2 局限性）
- cooldown 期间即使发现更好的变体也无法使用（可接受权衡）

### 理由

自改进能力需要最严格的安全护栏。POC-2 的 PAAC 审批门禁 100% 拦截率、零自动应用、0.3s 回滚时间提供了 "做了比没做好、做差了能迅速恢复" 的信心。选择逐步增量策略——V10 先交付基础 Pipeline，后续 WP 完善多候选和语义分析。

---

## ADR-003: Observability 架构 — Trace 格式/存储/UI

### 状态

✅ **已采纳** (Adopted)

### 上下文

V9 提供了计量和成本归因但这无法帮助开发者回答 "为什么这个 Agent run 失败了？" ——trace 数据分散在日志中、无法关联。随着 Mesh 分布式执行、自改进等复杂场景的出现，缺乏端到端可观测性将成为诊断和调试瓶颈。

POC-3 验证了轻量级分布式追踪层（5 种 span type）可嵌入运行时，开销 < 5% run latency，SQLite 持久化可行，Waterfall UI 可用且可交互。

### 决策

采用 **OTel 兼容 Span 模型 + SQLite 本地持久化 + Waterfall UI** 的三层架构。

#### 架构模式

```
AgentRunner / Adapter / Tool
  │ TraceHooks (5 种 span type)
  │
  ├── SpanBatchProcessor (async flush: 500ms / 50 spans)
  │     └── TraceRepository (Drizzle → SQLite: traces + trace_spans)
  │
  └── EventBus (trace 事件 → SSE 流)
        └── ObservabilityService (聚合查询)
              └── Waterfall UI (/v10/observability)
```

#### 具体决策项

| # | 决策 | 选项 | 选择理由 |
|---|------|------|---------|
| 1 | Trace 数据模型 | OTel Span 语义 (trace_id, span_id, parent_span_id, name, kind, start/end time, attributes, status) | 行业标准、可扩展至 OTel Collector/Jaeger |
| 2 | Span Type | agent_run, adapter_call, tool_exec, llm_inference, artifact_write | 覆盖 Agent 执行完整路径 |
| 3 | 持久化引擎 | SQLite (同库，新增 `traces` + `trace_spans` 表) | 本地优先原则，无新基础设施依赖 |
| 4 | 写入模式 | Async batch flush (500ms/50 spans) | 开销 < 5%，不阻塞主执行路径 |
| 5 | 默认 TTL | 30 天可配置 | 控制存储膨胀，合规需求保留期 |
| 6 | 采样率 | Phase 1: 100% → Phase 2: 自适应采样 | 初始全量采集确保调试覆盖 |
| 7 | 前端可视化 | Waterfall chart (自研 React 组件) | 轻量、可控、与现有 UI 框架一致 |

### 后果

**正面:**
- OTel 兼容——未来可透明切换 OTel Collector/Jaeger
- Async batch 写入——不阻塞 Agent 执行路径
- Waterfall UI 直接关联 token cost——可同时做性能诊断和成本归因
- SQLite 同库——零运维负担，本地优先兼容

**负面:**
- 单进程 trace——跨 mesh 实例的 trace 断裂（需 POC-3 + POC-1 联合 WP）
- 100% 固定采样率高负载时存储增长（Phase 2 解决）
- 进程崩溃可能丢失最近一批未 flush span（最多 500ms/50 spans）

### 理由

"先有 trace，再优化 trace" ——V10 的首要目标是让每个 Agent run 都产生可消费的 trace，让可观测性成为 Agent 开发的默认能力，而非事后添加。OTel 兼容保证了未来的生态系统接入能力，SQLite 同库保证了本地优先的设计约束。

---

## ADR-004: SDK 架构 — 类型安全工具定义/测试框架

### 状态

✅ **已采纳** (Adopted)

### 上下文

当前 Agent 工具定义需要**双声明**——同时维护 Zod Schema（运行时校验）和 JSON Schema（LLM 工具描述），导致 200+ 行模板代码、容易不一致、IDE 无类型提示。POC-4 验证了通过 `defineTool()` + Zod 类型推导自动生成 JSON Schema 可将代码量减少 73%，且与现有 ToolDef 1:1 兼容。

### 决策

发布 `@agenthub/sdk` TypeScript 包，采用 **Zod Schema → 自动 JSON Schema 推导**的核心模式，提供类型安全的工具定义、声明式 Agent 构建、本地测试 harness。

#### 架构模式

```
┌─ @agenthub/sdk ─────────────────────────────┐
│                                               │
│  defineTool({ schema: ZodType, handler })     │
│       │                                       │
│       ├─ Zod → JSON Schema 自动编译           │
│       └─ 类型安全的 handler(args) 参数         │
│                                               │
│  defineAgent({ tools, systemPrompt })         │
│       │                                       │
│       └─ 自动生成 CreateAgentArgs             │
│                                               │
│  registerTools(sdkTools, toolRegistry)        │
│       │                                       │
│       └─ SDK ToolDef → 运行时 ToolDef 转换    │
│                                               │
│  createTestHarness()                          │
│       ├─ replay 模式 (mock LLM)               │
│       └─ live 模式 (真实 LLM)                 │
│                                               │
│  testTool(tool, args, ctx)                    │
│       └─ 单工具单元测试                       │
│                                               │
└───────────────────────────────────────────────┘
```

#### 具体决策项

| # | 决策 | 选项 | 选择理由 |
|---|------|------|---------|
| 1 | Schema 库 | Zod（固定，V10 无适配器接口） | POC 验证成熟，社区最大 TypeScript schema 库 |
| 2 | 包发布 | 先 tsconfig paths 引用 → 后续 npm | Phase 1 降低流程开销，Phase 2 正式发布 |
| 3 | 兼容策略 | SDK → ToolDef 1:1 转换器 | 运行时零改动——现有 ToolRegistry 不变 |
| 4 | Test Harness 模式 | replay 为 Phase 1 主线 | replay 模式纯本地、零成本、CI 友好 |
| 5 | Dogfooding | 至少 1 内置 Agent + 1 工具用 SDK 重写 | 验证 SDK 在生产场景的可用性 |

### 后果

**正面:**
- 工具定义模板代码减少 73% (200+ → 42 行)
- 编译期类型安全——错误在 IDE 即时捕获，非运行时
- 与现有 ToolDef 1:1 兼容——现有 Agent 无需一次性迁移
- Test Harness 无需全栈启动——CI 测试 < 1s

**负面:**
- 固定 Zod——yup/io-ts 用户需等待 V10 后续 WP
- 内置 16 个工具和 5 个 Agent 需要逐步迁移（3-4 sprints）
- 增量迁移期间双 Schema 维护（SDK + 旧 ToolDef）增加短期负担

### 理由

消除双声明痛点直接影响开发者生产力——POC-4 的 73% 代码量减少是一个足够有说服力的信号。先锁定 Zod 避免适配器复杂度分散 Phase 1 交付，dogfooding 策略确保 SDK 在被外部采用前已经过内部验证。

---

## ADR-005: Governance 架构 — 注入检测/审计

### 状态

✅ **已采纳** (Adopted)

### 上下文

随着 Agent 能力边界扩展（Mesh 跨实例执行、自改进 Prompt 变异），AI 安全风险面同步扩大。Prompt 注入、越狱攻击、数据泄露是企业合规（EU AI Act、SOC2 AI、ISO 42001）的核心关注点。V9 已建立基础安全基线，但缺少实时的 AI 特定安全层。

POC-5 验证了 56 条检测规则覆盖 7 大类注入攻击，检测延迟 < 1ms (纯正则)，假阳性率 < 1%，审计追踪不可变。

### 决策

采用 **双阶段扫描 + 可插拔检测器 + 四模式策略** 的治理架构。

#### 架构模式

```
Conversation → MessageScanner (中间件)
  │
  └── InjectionGuardService
        ├── CompositeDetector
        │     ├── RegexDetector (56 规则, 7 类) ← Phase 1
        │     └── MLDetector (占位)              ← Phase 2
        │
        ├── PolicyEngine
        │     ├── disabled     — 完全关闭
        │     ├── audit-only   — 仅记录不阻断
        │     ├── strict       — 高风险 block + 中风险 audit
        │     └── block        — 所有匹配均阻断
        │
        └── InjectionAuditService → audit-service (不可变)
              └── 字段: timestamp, agentId, inputHash, result, policyVersion

ToolGateway → ToolScanner (第二扫描点)
  └── 同上 InjectionGuardService
```

#### 具体决策项

| # | 决策 | 选项 | 选择理由 |
|---|------|------|---------|
| 1 | Phase 1 检测引擎 | 正则规则引擎 | 延迟 < 1ms，FP < 1%，企业级可解释性 |
| 2 | 扫描点 | 双点扫描 (Message 钩子 + ToolGateway 中间件) | 用户输入 + 工具输出全覆盖 |
| 3 | 四模式配置 | disabled / audit-only / strict / block | 满足从开发到生产的全部场景 |
| 4 | 审计存储 | 复用 V9 audit-service (追加式) | 100% 复用——entityType 扩展即可 |
| 5 | 策略管理 | JSON 规则文件 + 内存加载 | 简单可靠，无需配置中心 |
| 6 | 规则分类 | 7 大类 (directive_override, role_escalation, data_exfiltration, sql_injection, encoding_bypass, system_prompt_leak, jailbreak) | 对齐 OWASP LLM Top 10 + MITRE ATLAS |

### 后果

**正面:**
- 规则引擎 < 1ms——对运行时几乎零影响
- FP < 1%——POC 烟雾测试零误报
- V9 audit-service 100% 复用——审计基础设施无需重写
- 可插拔检测器接口——后续 ML 模型可透明接入

**负面:**
- Phase 1 仅正则——无法检测语义级注入（如角色扮演诱导）
- 审计日志无链式签名——SQLite 非真正不可变存储
- 编码/混淆绕过检测基础——复杂绕过可能漏检
- 策略变更需重启服务（热加载为 Phase 2）

### 理由

面向企业的 AI 治理需要从第一天就内建。选择简单规则引擎作为 Phase 1 是因为：延迟最低、可解释性最强、FP 率经过 POC 验证。可插拔接口设计确保未来 ML 检测器可以"插"进来而不改变架构——这符合 V10 设计约束 #5 (可插拔接口)。四模式满足从开发调试到生产阻断的全旅程需求。

---

## ADR 索引

| ID | 标题 | 状态 | 关键依赖 |
|----|------|------|---------|
| ADR-001 | Mesh Runtime 架构 — P2P 发现/路由/执行 | ✅ 已采纳 | V9 Federation |
| ADR-002 | Self-Improvement 架构 — 失败分析/变异/审批 | ✅ 已采纳 | V9 PAAC, SkillService |
| ADR-003 | Observability 架构 — Trace 格式/存储/UI | ✅ 已采纳 | V9 EventBus, CostMeter |
| ADR-004 | SDK 架构 — 类型安全工具定义/测试框架 | ✅ 已采纳 | V9 ToolRegistry, ToolDef |
| ADR-005 | Governance 架构 — 注入检测/审计 | ✅ 已采纳 | V9 audit-service, security.ts |

---

## 设计约束追认

以下设计约束已在所有 ADR 中被一致遵循：

1. **向后兼容** — 所有 ADR 均通过 feature flag 默认关闭确保 0 regression
2. **本地优先** — 所有新增功能在 SQLite + 单实例模式下运行
3. **无新数据库引擎** — 仅 Drizzle + SQLite/PostgreSQL
4. **性能预算** — Mesh < 2× · Trace < 5% · Injection < 10%
5. **可插拔接口** — Detector / DiscoveryProvider / Adapter 均为接口抽象
6. **审计可追溯** — 所有变更、决策、策略事件写入 audit trail

> 本文件记录了 V10 版本的 5 项架构决策。所有决策基于 POC 验证结果，在架构冻结时一并审批通过。
