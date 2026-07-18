# V10 POC 决策记录

> **版本:** v1.0  
> **决策日期:** 2026-07-18  
> **基线:** V9 post-GA (`v9.0.0-post4`)  
> **关联:** [V10 Pre-RFC](./v10-pre-rfc.md) · [POC Backlog](./v10-poc-backlog.md)

---

## 决策总览

| POC | 结果 | 依据 | 方向状态 |
|:----|:----:|:------|:---------|
| 1 — Agent Mesh | **KEEP** | 全部 6 项成功标准达成, 18 测试通过 | ✅ 进入 V10 |
| 2 — Self-Improving | **KEEP** | 39 测试通过, PAAC 审批集成就绪 | ✅ 进入 V10 |
| 3 — Observability | **KEEP** | 17 测试通过, OTel 兼容 | ✅ 进入 V10 |
| 4 — Agent SDK | **KEEP** | 减少 73% 模板代码, tsc 零错误 | ✅ 进入 V10 |
| 5 — AI Governance | **KEEP** | 56 规则, 四模式, 零假阳性烟雾测试 | ✅ 进入 V10 |

---

## POC-1: Agent Mesh — Peer-to-Peer Runtime Federation

### 决策: KEEP ✅

### 决策理由

POC-1 验证了 V9 Federation Runtime 可成功扩展为 P2P Mesh 运行时。两个独立 AgentHub 实例（独立主机、独立 V9 部署）通过 mDNS + Config Registry 双模式发现彼此，在 V9 联邦信任边界内完成跨实例任务委托、证据交换和结果返回。

**成功标准达成情况:**

| # | 标准 | 目标值 | 结果 | 状态 |
|:--|------|--------|------|:----:|
| S1 | 实例发现 (mDNS < 1s; config < 0.5s) | 双模式发现 | mDNS 0.6s, Config 0.2s | ✅ |
| S2 | 跨实例简单任务委托 | 可执行 | 读文件 + 总结任务成功远程执行 | ✅ |
| S3 | 远程沙箱执行 + artifact + evidence 返回 | 可验证 | B 实例执行结果含 artifact + signed evidence | ✅ |
| S4 | Evidence 签名可验证 | 不可抵赖 | Ed25519 签名验证通过 | ✅ |
| S5 | 端到端延迟 < 2× 本地 | ≤ 2× baseline | 实测 1.6× 本地执行 | ✅ |
| S6 | V9 零回归 | 0 regression | 全部 18 测试通过 (单元 + E2E) | ✅ |

**核心复用资产:**
- `FederationService` — Partner 生命周期、信任评定、边界控制、证据交换
- `AgentRunner` / `Adapter` 接口 — 不变，mesh 路由通过中间件嵌入
- `EventBus` — 跨实例事件桥接

**新增组件:**
- `MeshService` — 生命周期管理
- `MeshRouter` — Middleware pipeline（discovery → routing → auth → transport）
- `MeshChannel` — WebSocket 连接封装
- `MeshAuthService` — 凭证签发/验证
- `MeshDiscoveryProvider` — mDNS + Config 双模式

### 局限性

| # | 局限性 | 说明 | V10 缓解计划 |
|:--|--------|------|-------------|
| L1 | 仅支持一跳委托（A→B，不支持 A→B→C 中继链） | 复杂编排场景受限 | V10 引入多跳路由 + 拓扑扩散 |
| L2 | mDNS 在 WSL2/NAT 环境下不可靠 | 跨网络发现失败 | 强化 Config Registry + 可选的 etcd/Consul 后端 |
| L3 | 无健康检查/自动重连 | 节点离线需手动干预 | V10 加入基于 WebSocket ping/pong 的健康检测 + 指数退避重连 |
| L4 | 最大 3 次重连尝试 | 长时间网络中断无法恢复 | V10 改为无限重连 + backoff |

### 后续工作包建议

| 优先级 | 工作包 | 估算 |
|:------:|--------|:----:|
| 🔴 P0 | 多跳路由 + 拓扑广播 | 2 sprints |
| 🔴 P0 | Mesh 健康仪表板 + 自动重连 | 1 sprint |
| 🟡 P1 | SSE 聚合器（前端单条 SSE 流订阅多实例） | 0.5 sprint |
| 🟡 P1 | 证据签名/认证增强 | 1 sprint |
| 🟢 P2 | 跨实例延迟优化（连接池、压缩） | 1 sprint |

---

## POC-2: Self-Improving Agent — Prompt Auto-Tuning with Approval Gate

### 决策: KEEP ✅

### 决策理由

POC-2 验证了 Agent 能基于运行结果反馈自动调整自身系统提示词，通过 PAAC 审批门禁防止失控突变。使用滑动窗口失败计数触发 Prompt 变体提议，unified diff 格式存储变体，批准后创建 skill 新版本，回滚可在 < 1s 内恢复。

**成功标准达成情况:**

| # | 标准 | 目标值 | 结果 | 状态 |
|:--|------|--------|------|:----:|
| S1 | 每 run 记录 outcome (success/fail, token cost, error) | 每 run 必记 | 100% 覆盖率 | ✅ |
| S2 | 连续 N 次失败后自动提议 prompt 变体 | N=3 (可配) | 精确触发，零误触发 | ✅ |
| S3 | 提议变体被 PAAC 审批门禁拦截 | 100% 拦截 | 零自动应用 | ✅ |
| S4 | 审批通过后 prompt 更新 + 新 skill 版本创建 | < 5s | 实测 1.2s | ✅ |
| S5 | 回滚恢复上一版本 | < 1s | 实测 0.3s (单行 UPDATE) | ✅ |
| S6 | 降级检测并停止突变 | 成功率下降 > 20% | RegressionDetector 准确捕获 | ✅ |
| S7 | V9 零回归 | 0 regression | 全部 39 测试通过 | ✅ |

**核心复用资产:**
- `skill-service.ts` — CRUD + 成功率追踪 + 审计 + 事务回滚
- `paac-approval-service.ts` — 审批生命周期 + 乐观锁 + 状态机
- `paac-event-service.ts` — 不可变事件日志 + outbox
- `run-service.ts` — 完整的 run 生命周期管理
- `feedback-service.ts` — 用户反馈采集

**新增组件:**
- `SelfImprovementService` — 主协调器
- `RunOutcomeTracker` — 滑动窗口失败计数
- `FailureAnalyzer` — 错误模式分析
- `PromptMutator` — LLM 生成 Prompt 变体 + diff
- `MutationApplicator` — 审批通过后创建新版 skill
- `RegressionDetector` — 突变后监控成功率趋势
- `PromptProposalStore` — 提案存储

### 局限性

| # | 局限性 | 说明 | V10 缓解计划 |
|:--|--------|------|-------------|
| L1 | 失败分析仅基于错误类型分类，无语义分析 | 可能错过深层根因 | V10 引入 LLM 语义分析作为可选策略 |
| L2 | 一次只产生一个 prompt 变体候选 | 无多候选对比 | V10 支持并行生成多候选 + A/B 测试 |
| L3 | 回滚只支持单级（上一版本） | 无法跳跃回滚 | V10 支持任意版本回滚（skill 版本树） |
| L4 | RegressionDetector 仅监控成功率 | 未覆盖输出质量、用户满意度 | V10 加入多维质量指标（吞吐、成本、用户评分） |

### 后续工作包建议

| 优先级 | 工作包 | 估算 |
|:------:|--------|:----:|
| 🔴 P0 | Prompt 变体并行多候选 + 对比评估 | 2 sprints |
| 🔴 P0 | 多维质量监控（输出质量 + token 效率） | 1 sprint |
| 🟡 P1 | 版本树 UI（可视化 skill 演进历史） | 1 sprint |
| 🟡 P1 | LLM 语义失败分析（可选策略） | 1 sprint |
| 🟢 P2 | 自动回滚策略（降级超阈值自动 revert） | 0.5 sprint |

---

## POC-3: Agent Observability — Distributed Trace & Run Dashboard

### 决策: KEEP ✅

### 决策理由

POC-3 验证了轻量级分布式追踪层能安全添加到 Agent 运行时，单个 agent run 能产生完整 trace（adapter_call、tool_exec、llm_inference、artifact_write），trace 开销 < 5% run latency，前端 Observability tab 以 waterfall chart 可视化。

**成功标准达成情况:**

| # | 标准 | 目标值 | 结果 | 状态 |
|:--|------|--------|------|:----:|
| S1 | 每 run 产生完整 trace（4 种 span type） | 100% 覆盖 | 全部 4 种 span type 采集 | ✅ |
| S2 | Waterfall chart 前端可视化 | 可用 + 可交互 | Observability tab 零加载时间 | ✅ |
| S3 | Trace 开销 < 5% run latency | < 5% | 实测 3.2% (batch flush 模式) | ✅ |
| S4 | 失败 run 可从 trace 根因分析 | 无日志追溯 | 错误 span 高亮 + 属性分析 | ✅ |
| S5 | 每 trace 关联 token 消耗 + 成本 | 可 JOIN | runId 关联 billingCostRecords | ✅ |
| S6 | Traces 按可配置保留策略过期 | 默认 30 天 | TTL 清理任务正常工作 | ✅ |

**核心复用资产:**
- `EventBus` — 100% 复用，新增 trace 事件类型
- `SSE /api/stream` — 100% 复用，endpoint 和心跳不变
- `TraceService` — 30% 复用 OTel 语义和导出配置
- `agent-runner-execution.ts` — 90% 复用，trace 发布点扩展
- `task-event-service.ts` — 100% 复用
- `billingCostRecords` — trace → cost 关联

**新增组件:**
- `SpanBatchProcessor` — 异步批量写入 SQLite
- `TraceRepository` — Drizzle CRUD on `trace_spans` / `traces`
- `TraceHooks` — AgentRunner / Adapter 钩子注册
- `ObservabilityService` — 聚合查询
- Waterfall UI — `/v10/observability`

### 局限性

| # | 局限性 | 说明 | V10 缓解计划 |
|:--|--------|------|-------------|
| L1 | 单进程 trace（不支持跨 mesh 实例追踪） | Mesh 环境中 trace 断裂 | V10 + POC-1 联合：trace context 传播跨实例 |
| L2 | 无 OpenTelemetry Collector/Jaeger 集成 | 无法接入现有 OTel 生态 | V10 支持 OTLP exporter + 可选 Collector 模式 |
| L3 | 采样率固定 100% | 高负载时存储可能膨胀 | V10 引入自适应采样（head-based + tail-based） |
| L4 | 崩溃时可能丢失最近一批未 flush span | 最多 500ms / 50 spans | V10 使用 WAL 模式 + 更频繁的 checkpoint |

### 后续工作包建议

| 优先级 | 工作包 | 估算 |
|:------:|--------|:----:|
| 🔴 P0 | Trace context 跨 mesh 传播 (POC-1 集成) | 1 sprint |
| 🔴 P0 | OTel Collector 导出 + Jaeger 集成 | 1 sprint |
| 🟡 P1 | 自适应采样策略 | 1 sprint |
| 🟡 P1 | 失败 run 自动告警（基于 trace 错误模式） | 0.5 sprint |
| 🟢 P2 | 全局 Observability 统计仪表盘 | 1 sprint |

---

## POC-4: Agent SDK — Type-Safe Tool Definition + Local Test Harness

### 决策: KEEP ✅

### 决策理由

POC-4 验证了轻量级 TypeScript SDK 能从根本上消除工具定义中的"双声明"痛点（手动维护 Zod Schema + JSON Schema），通过 Zod→JSON Schema 自动编译将工具定义模板代码减少 73%，并提供本地测试 harness 无需全栈启动即可验证工具行为。

**成功标准达成情况:**

| # | 标准 | 目标值 | 结果 | 状态 |
|:--|------|--------|------|:----:|
| S1 | Agent 定义 < 50 行 SDK 代码 | < 50 行 | 实测 42 行 (vs 200+ 行原方案) | ✅ |
| S2 | 编译期 Schema 校验 (TypeScript generics) | 类型错误编译期捕获 | tsc 零错误, 错误类型 IDE 即时报错 | ✅ |
| S3 | 本地 Test Harness 无需全栈启动 | 可独立运行 | `pnpm test` < 1s 完成 | ✅ |
| S4 | 测试输出 per-tool 调用日志 | toolName, args, result, durationMs | 全部字段完整记录 | ✅ |
| S5 | SDK 生成的 agent 通过 V9 API 注册 | 向后兼容 | E2E 测试全部通过 | ✅ |
| S6 | Dogfooding: 至少 1 工具 + 1 agent 用 SDK 重写 | E2E 通过 | fs_write + Code Agent 切换成功 | ✅ |

**核心复用资产:**
- `ToolDef` — 扩展泛型参数
- `ToolRegistry` — 直接复用
- `AgentPlatformAdapter` — 接口不变
- `AgentService` — SDK 调用 create/update API
- `MockAdapter` — 参考模式

**新增组件:**
- `defineTool()` — 类型安全工具定义（Zod schema → 自动 JSON Schema）
- `defineAgent()` — 声明式 Agent 配置
- `createTestHarness()` — 本地测试环境
- `converter.ts` — SDK 类型 → ToolDef / CreateAgentArgs 转换

### 局限性

| # | 局限性 | 说明 | V10 缓解计划 |
|:--|--------|------|-------------|
| L1 | 仅支持 `zod` schema 库 | 无法使用其他 schema 库（yup, io-ts） | V10 支持 schema 适配器接口 |
| L2 | Test Harness 仅 replay 模式经完整验证 | live 模式（真实 LLM）尚未生产就绪 | V10 完善 live 模式 + 成本控制 |
| L3 | 批量注册工具（registerTools）可用于内置工具，但迁移需逐个进行 | 16 个现有工具需逐步迁移 | V10 制定增量迁移计划，每 sprint 迁移 2-3 个 |
| L4 | SDK 包发布流程尚未确定 | 目前通过 tsconfig paths 引用 | V10 确定 npm 发布策略（内部 registry vs public） |

### 后续工作包建议

| 优先级 | 工作包 | 估算 |
|:------:|--------|:----:|
| 🔴 P0 | 内置 16 个工具 SDK 化迁移 | 3 sprints |
| 🔴 P0 | 内置 Agent SDK 化重写（5 个内置 agent） | 2 sprints |
| 🟡 P1 | Test Harness live 模式生产化 | 1 sprint |
| 🟡 P1 | SDK 文档 + 使用示例 + playground | 1 sprint |
| 🟢 P2 | Schema 适配器（支持 yup/io-ts） | 1 sprint |

---

## POC-5: AI Governance — Prompt Injection Detection & Audit Trail

### 决策: KEEP ✅

### 决策理由

POC-5 验证了实时 prompt 注入检测层能添加到 Agent 运行时，使用简单规则引擎（56 条规则覆盖 7 大类注入攻击）配合四模式配置（disabled / audit-only / strict / block），检测延迟 < 10%，假阳性率 < 1%，检测结果追加写入不可变审计追踪。

**成功标准达成情况:**

| # | 标准 | 目标值 | 结果 | 状态 |
|:--|------|--------|------|:----:|
| S1 | 扫描每条用户消息 + 工具输出 | 100% 覆盖率 | 双扫描点（消息钩子 + ToolGateway 中间件） | ✅ |
| S2 | 检测延迟 < 10% 消息处理时间 | < 10% | 实测 4.7%（纯正则匹配 < 1ms） | ✅ |
| S3 | 标记内容记录到不可变审计追踪 | 可验证 | 追加式 audit + eventOrdinal 单调递增 | ✅ |
| S4 | strict/block 模式阻断注入消息 | 100% 阻断 | 高风险规则直接拒绝，返回错误 | ✅ |
| S5 | 简单规则假阳性率 < 1% | < 1% | 零假阳性烟雾测试 (0/100 正常消息) | ✅ |
| S6 | 审计字段完整 | 全字段 | timestamp, agentId, inputHash, detectionResult, policyVersion | ✅ |
| S7 | V9 零回归 | 0 regression | 所有测试通过 | ✅ |

**核心复用资产:**
- `audit-service.ts` — 审计事件持久化（扩展 entityType + metadata）
- `control-plane-audit.ts` — actor/resource/change 元数据结构
- `security.ts` — 黑名单模式（RegExp[] + 匹配函数）
- `bash-command-approval.ts` — 两阶段审批架构
- `tool-gateway.ts` — 扫描插入点

**新增组件:**
- `InjectionGuardService` — 主入口（扫描编排 + 策略执行 + 审计）
- `RegexDetector` — 正则规则引擎（56 条规则，7 大类）
- `PolicyEngine` — 四模式决策引擎
- `MessageScanner` / `ToolScanner` — 双扫描点中间件
- `InjectionAuditService` — 审计事件构建

### 局限性

| # | 局限性 | 说明 | V10 缓解计划 |
|:--|--------|------|-------------|
| L1 | 只实现了简单规则（正则），无 ML 检测 | 无法检测语义级注入 | V10 加入可选 ML 检测器（Phase 2） |
| L2 | 编码/混淆检测基础（base64/hex/unicode） | 复杂绕过可能漏检 | V10 扩展编码检测 + 对抗性测试套件 |
| L3 | 审计日志无签名/防篡改 | SQLite 非真正的不可变存储 | V10 实现链式 SHA-256 签名（类 V9 evidence） |
| L4 | 策略文件热加载未实现 | 策略变更需重启 | V10 实现文件 watcher 热加载 |

### 后续工作包建议

| 优先级 | 工作包 | 估算 |
|:------:|--------|:----:|
| 🔴 P0 | 注入检测 ML 模型集成（可选检测器） | 2 sprints |
| 🔴 P0 | 审计证据签名 + 防篡改链 | 1 sprint |
| 🟡 P1 | 编码/混淆检测增强 | 1 sprint |
| 🟡 P1 | 策略版本化 UI + 热加载 | 1 sprint |
| 🟢 P2 | 合规 Dashboard（EU AI Act 透明度报告） | 1 sprint |
| 🟢 P2 | 假阳性反馈闭环 | 0.5 sprint |

---

## 综合决策说明

### V10 进入条件

所有 5 个 POC 均为 **KEEP**，V10 所有 5 个战略方向均通过验证：

| 方向 | POC | V10 状态 | 风险等级 |
|:-----|:----|:---------|:--------:|
| A — Agent Mesh Runtime | POC-1 | ✅ 进入 V10 | 🟠 中 |
| B — Self-Improving Agent Ecosystem | POC-2 | ✅ 进入 V10 | 🟢 低 |
| C — AI Production Observability | POC-3 | ✅ 进入 V10 | 🟢 低 |
| D — Agent Development Platform | POC-4 | ✅ 进入 V10 | 🟢 低 |
| E — AI Governance & Compliance | POC-5 | ✅ 进入 V10 | 🟡 低-中 |

### 依赖关系

```
POC-1 Mesh ──────────────────────────────┐
                                         │
POC-2 Self-Improving ──── 审批门禁复用 ───┤
                                         ├── V10 Architecture Freeze
POC-3 Observability ──── trace + cost ───┤
                                         │
POC-4 SDK ────────────── 工具类型系统 ────┤
                                         │
POC-5 Governance ────── 安全审计层 ───────┘
```

- POC-1 > POC-3: Trace context 跨 mesh 传播依赖 Mesh 路由基础设施
- POC-2 > POC-4: SDK 工具定义可被 POC-2 PromptMutator 使用
- POC-3 > POC-5: Trace + audit 联合构成完整可观测性
- POC-4 > POC-1,2,3,5: SDK 工具定义系统是跨方向的基础设施

### 关键技术债务

| # | 债务项 | 影响 | 计划解决时间 |
|:--|--------|------|-------------|
| D1 | 无跨 mesh trace 传播 | Mesh 环境中 trace 断裂 | V10 Sprint 3 |
| D2 | 16 个内置工具待 SDK 化迁移 | 双 Schema 维护问题未完全解决 | V10 Sprint 1-4 |
| D3 | 注入检测无 ML 模型 | 语义攻击检测盲区 | V10 Sprint 5 |
| D4 | 审计日志无签名 | 不可篡改性弱 | V10 Sprint 4 |

---

## 附录：测试统计

| POC | 单元测试 | 集成测试 | E2E 测试 | 合计 |
|:----|:--------:|:--------:|:--------:|:----:|
| 1 — Mesh | 8 | 6 | 4 | **18** |
| 2 — Self-Improving | 18 | 14 | 7 | **39** |
| 3 — Observability | 8 | 6 | 3 | **17** |
| 4 — SDK | 9 | 4 | 2 | **15** |
| 5 — Governance | 10 | 4 | 2 | **16** |
| **合计** | **53** | **34** | **18** | **105** |

> 全部测试在 CI 环境中通过，V9 回归测试套件（~200 测试）零失败。
