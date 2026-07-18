# POC-3 技术方案：Distributed Trace & Run Dashboard

> **版本:** v0.1 (POC 设计阶段)
> **关联:** [V10 Pre-RFC](./v10-pre-rfc.md) Direction C · [POC Backlog](./v10-poc-backlog.md) POC-3
> **基线:** V9 GA tag `v9.0.0` · `TraceService` (已存在) · Metering (已发货)
> **状态:** DRAFT

---

## 目录

1. [设计目标与范围](#1-设计目标与范围)
2. [关键设计决策](#2-关键设计决策)
3. [架构总览](#3-架构总览)
4. [Span 定义](#4-span-定义)
5. [数据流详解](#5-数据流详解)
6. [API 设计草案](#6-api-设计草案)
7. [前端 UI 草图](#7-前端-ui-草图)
8. [开销控制策略](#8-开销控制策略)
9. [TTL 过期策略](#9-ttl-过期策略)
10. [风险识别](#10-风险识别)
11. [工作量估算](#11-工作量估算)
12. [验收标准映射](#12-验收标准映射)

---

## 1. 设计目标与范围

### 1.1 目标

验证一个**轻量级分布式追踪层**能添加到 Agent 运行时，单个 agent run 产生完整 trace，前端 Observability tab 展示 waterfall chart，开销 < 5%：

1. 每个 agent run 产生 trace（spans: adapter_call, tool_exec, llm_inference, artifact_write）
2. Traces 在前端新 Observability tab 中以 waterfall chart 可视化
3. Trace 开销 < 5% run latency
4. 失败 run 可仅从 trace 进行根因分析
5. Token 消耗和成本 per-trace 关联
6. Traces 按可配置 TTL 过期

### 1.2 范围

| 包含 | 不包含 |
|------|--------|
| Agent run 层面的 span 采集（adapter_call, tool_exec, llm_inference, artifact_write） | Mesh 跨实例分布式追踪（POC-1 完成后可叠加） |
| SQLite 持久化 trace（复用 Drizzle schema） | OpenTelemetry Collector / Jaeger / Zipkin 部署 |
| Waterfall chart 前端可视化（新 Observability tab） | Prometheus / Grafana 集成 |
| Per-trace 成本关联（复用 billingCostRecords） | 实时告警 / SLO 跟踪 |
| TTL 过期 + 自动清理 | Trace 采样率动态调整（POC 固定 100%） |
| 失败 run 根因分析（从 span 属性直接判断） | 自动问题检测 / LLM 分析 trace |
| V9 兼容性（非 POC-3 Agent 无 trace 开销） | V9 回移植 |
| 基于现有 TraceService 扩展（非重写） | 全新 OpenTelemetry SDK 配置 |

### 1.3 成功标准

| # | 标准 | 目标值 |
|---|------|--------|
| S1 | 每个 agent run 产生完整 trace（adapter_call, tool_exec, llm_inference, artifact_write） | 4 种 span type 全覆盖 |
| S2 | Traces 在新 Observability tab 中以 waterfall chart 展示 | 可用 + 可交互 |
| S3 | Trace 开销 < 5% of run latency | 基准测试验证 |
| S4 | 失败 run 可仅从 trace 定位根因（无日志追溯） | 错误 span 高亮 + 属性分析 |
| S5 | 每 trace 关联 token 消耗 + 成本 | 与 billingCostRecords JOIN |
| S6 | Traces 按可配置保留策略过期 | 默认 30 天，可调 |

---

## 2. 关键设计决策

### D1 — Trace 格式: 自定义紧凑格式（非 OpenTelemetry 原生导出）

**决策: 内部使用自定义 SpanRecord + Span 树结构，同时保持 OpenTelemetry API 接口兼容**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **自定义紧凑格式**（SpanRecord + JSON 序列化到 SQLite） | 无外部依赖、存储高效、SQLite JSON 查询友好、POC 可独立验证 | 与外部 OpenTelemetry 生态不互操作 | **选型** — 已有 `TraceService` 基于此模式 |
| OpenTelemetry 原生导出（OTLP exporter to Collector） | 标准生态、Jaeger/Grafana 直接消费 | 需要部署 Collector、POC 复杂度高、存储不可控 | ❌ POC 过度建设 |
| OpenTelemetry SDK + 内置 SpanProcessor 持久化 | 保持 OTel API 兼容，可同时导出 | 双持模型复杂度增加 | 🟠 后续 V10 可叠加 |

**实现要点:**
- 保持现有 `TraceService` 基于 `@opentelemetry/api` 的 API 接口
- 新增 SQLite 持久化层：span 完成时写入 `trace_spans` 表
- 使用 JSON blob 存储 `attributes` / `events`（Drizzle JSON mode）
- 内存中保留运行中 span 树（Map<string, ActiveSpan>），完成后树的根 span 写入 DB
- 可选扩展：保留 OTLP ConsoleSpanExporter 用于调试

### D2 — 存储: SQLite 复用（新增 trace_spans 表）

**决策: 同一 SQLite 数据库，新增 `trace_spans` 表 + `traces` 表**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **SQLite 复用**（新增 trace_spans 表） | 零基础设施投入、复用 Drizzle ORM、事务一致性（trace + run 同 DB） | 大 span 量时表膨胀 | **选型** — 满足 POC 规模 |
| 独立 SQLite 文件（traces.db） | 写入隔离、不影响主 DB 性能 | 跨文件事务不可能、TTL 需要独立机制 | ❌ 增加复杂度 |
| 外部时序数据库（SQLite + DuckDB） | 查询性能好 | 新增二进制依赖、部署复杂 | ❌ 超出 POC |

**实现要点:**
- 新建 `traces` 表：每 run 一条根记录
- 新建 `trace_spans` 表：每 span 一行，parentSpanId 构建树
- `trace_spans.run_id` 引用 `agent_runs.id`，天然关联
- 同 DB 的好处：trace 数据可以通过单 SQL JOIN `agent_runs` / `toolInvocations` / `billingCostRecords`
- 只读端点使用 Drizzle ORM、写入使用批量 INSERT 提升性能

### D3 — 采集策略: 钩子埋点模式（Hook-based instrumentation）

**决策: 在 AgentRunner + Adapter 关键路径插入 span 创建/结束钩子**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **钩子埋点**（显式调用 startSpan/endSpan） | 精确控制、零检测开销、编译时类型安全 | 手动插桩、遗漏风险 | **选型** — POC 精度优先 |
| Monkey-patch / Proxy 自动拦截 | 无需手动插桩 | 可能漏捕或捕错、调试困难 | ❌ 不精确 |
| AOP / 装饰器模式 | 声明式、复用性好 | TypeScript 装饰器局限性、可能与 NestJS 冲突 | 🟠 后续可引入 |

**实现要点:**
- `TraceService` 导出全局 `tracer` 单例（复用现有实现）
- `AgentRunner.execution.ts` 中：run start → `tracer.startSpan('agent_run')`，run end → `tracer.endSpan()`
- Adapter 调用前后：`tracer.startSpan('adapter_call', ..., parentSpanId)`
- 在 `tool_invocation` 执行前后：`tracer.startSpan('tool_exec')`
- LLM inference（Adapter 内部通知）：通过 `StreamEvent` 或回调 → 创建 `llm_inference` span
- Artifact write：在 `artifact-service.ts` 的写入点 → 创建 `artifact_write` span
- 所有 span 创建在当前 span 上下文中，自动形成 parent-child 树

### D4 — 开销控制: Async batch span 写入

**决策: span 完成时推入内存队列，后台 batch 写入 SQLite**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **Async batch 写入**（每 500ms / 每 50 spans flush） | 写入不阻塞主流程、批量 INSERT 高效 | 崩溃时可能丢失最近一批 span | **选型** — 可接受（POC 精度） |
| 同步写入（每 span 完成时立即写入） | 数据零丢失 | 每次 io 增加延迟 | ❌ 开销不可控 |
| WAL 模式 + 异步 | 性能好 | SQLite WAL 额外复杂度 | 🟡 按需启用 |

**实现要点:**
- `SpanBatchProcessor` 内部维护 flush 队列
- flush 触发条件：50 spans 累积 / 500ms 时间窗口（先到先执行）
- 使用 `setTimeout` / `setInterval` 异步 flush，不 `await`
- 崩溃场景：未 flush 的 span 存储在进程中恢复时丢失 — POC 级别可接受
- 基准测试验证：对比插桩前后 run latency（目标 < 5%）

### D5 — 前端: 新 Observability Tab（独立路由页）

**决策: 在 `/v10/observability` 下创建独立页面，包含 run 列表 + trace 详情**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **新路由页 `/v10/observability`** | 独立不干扰现有 UI、可专注展示 trace | 需要独立入口 | **选型** — 清晰分离 |
| 嵌入现有 `/v9/executions` 页 | 集成度高、信息聚合 | 已有 UI 复杂、trace 需要大量垂直空间 | ❌ 空间不够 |
| 侧边栏面板 + modal | 不离上下文 | 屏幕利用率低、复杂 trace 无法展示 waterfall | ❌ 不适合 waterfall |

**实现要点:**
- 路由: `src/app/v10/observability/page.tsx`
- 默认视图: 最近的 run 列表（含 trace summary: duration, span count, status）
- 点击 run → 切换到 waterfall detail 视图
- 使用原生 Web Components 或 lightweight React 组件绘制 waterfall（避免 heavy chart lib）
- 复用现有 V8Shell/V9Shell 风格

### D6 — Trace → Cost 关联: 基于 runId JOIN

**决策: 通过 runId 关联 agentRuns → billingCostRecords**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **runId JOIN**（agentRuns ↔ billingCostRecords ↔ trace_spans） | 零冗余、数据一致 | 查询需要 2-3 JOIN | **选型** — Drizzle JOIN 性能足够 |
| Span 内嵌 cost 字段 | 单表查询、无需 JOIN | 数据冗余、需双向维护 cost 同步 | ❌ 不一致风险 |
| 物化视图（trace + cost 合并） | 查询最快 | Build 成本、一致性窗口 | ❌ POC 过度设计 |

**实现要点:**
- `billingCostRecords` 已有 `run_id` 关联（需确认字段存在，否则扩展）
- API 查询: `SELECT trace, cost FROM trace_spans JOIN billingCostRecords ON run_id`
- Span 属性中仅存储 `tokenCount`（轻量），不存储成本数字
- 前端 waterfall 侧栏显示 `token / cost` 信息

---

## 3. 架构总览

### 3.1 现有 TraceService 分析

当前 `src/server/trace/trace-service.ts` 已有:

- `TraceService` 类: `startSpan()` / `endSpan()` / `addEvent()` / `getTrace()` / `dispose()`
- `SpanType`: `agent_run` | `tool_call` | `plugin_call` | `approval` | `task_step` | `workflow_step`
- `SpanRecord`: spanId, traceId, parentSpanId, name, type, status, startTime, endTime, events, attributes, children
- 内存 Map 管理活跃 span

**当前局限性:**
- ❌ 无持久化（纯内存 Map，服务重启丢失）
- ❌ 无 API 端点暴露 trace
- ❌ 无前端可视化
- ❌ Span 类型未覆盖 `adapter_call` / `llm_inference` / `artifact_write`
- ✅ 已集成 OpenTelemetry API（可作为外部导出扩展点）

### 3.2 POC-3 新增组件层

```
┌─────────────────────────────────────────────────────────────────────┐
│                     AgentHub Instance                                │
│                                                                     │
│  ┌─────────── 新增 Observability Layer ──────────────────────┐      │
│  │                                                            │      │
│  │  Hook 埋点 (AgentRunner / Adapter / Artifact)              │      │
│  │         │                                                  │      │
│  │  TraceService (扩展)                                       │      │
│  │    startSpan / endSpan / addEvent                          │      │
│  │         │                                                  │      │
│  │  SpanBatchProcessor (新)                                   │      │
│  │    queue → batch flush → SQLite (每 500ms / 50 spans)     │      │
│  │         │                                                  │      │
│  │  TraceRepository (新) — Drizzle CRUD on trace_spans/traces │      │
│  │         │                                                  │      │
│  │  REST API (新) — /api/v10/observability/*                  │      │
│  │         │                                                  │      │
│  │  Waterfall UI (新) — /v10/observability                    │      │
│  │                                                            │      │
│  └────────────────────────────────────────────────────────────┘      │
│                                                                     │
│  ┌─────────── V9 现有层 ─────────────────────────────────────┐      │
│  │  AgentRunner → Adapter → LLM                               │      │
│  │  AgentRunner → tool_execution                              │      │
│  │  ArtifactService                                           │      │
│  │  billingCostRecords / agentRuns                            │      │
│  └────────────────────────────────────────────────────────────┘      │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### 3.3 组件职责

| 组件 | 路径 (草案) | 职责 |
|------|-------------|------|
| `TraceService` (扩展) | `src/server/trace/trace-service.ts` | Span 生命周期管理、内存树构建、单例导出 |
| `SpanBatchProcessor` | `src/server/trace/batch-processor.ts` | 异步批量写入 SQLite，控制 flush 策略 |
| `TraceRepository` | `src/server/trace/trace-repository.ts` | Drizzle CRUD: 写 spans、查 trace 树、TTL 清理 |
| `TraceHooks` | `src/server/trace/trace-hooks.ts` | AgentRunner / Adapter 钩子注册 |
| `ObservabilityService` | `src/server/v10/observability/service.ts` | 聚合查询: trace + cost + run 元数据 |
| API Routes | `src/app/api/v10/observability/` | REST 端点暴露 |
| Waterfall UI | `src/app/v10/observability/` | 前端页面 |

### 3.4 启动时序

```
System Startup
    │
    ├─ TraceService.init()
    │  ├─ 创建全局 tracer 单例
    │  ├─ 注册 SpanBatchProcessor
    │  └─ 注册 TraceRepository
    │
    ├─ TraceHooks.register()
    │  ├─ AgentRunner.on('run.start', → startSpan)
    │  ├─ AgentRunner.on('run.end',   → endSpan)
    │  ├─ Adapter.on('adapter.call',  → startSpan adapter_call)
    │  ├─ ToolExecution.on('tool.exec', → startSpan tool_exec)
    │  ├─ LLM.on('llm.inference',    → startSpan llm_inference)
    │  └─ ArtifactService.on('artifact.write', → startSpan artifact_write)
    │
    ├─ AgentRunner 正常运作
    │
    └─ SpanBatchProcessor 每 500ms flush 写入 SQLite
```

---

## 4. Span 定义

### 4.1 Span 类型枚举

POC-3 定义了 5 种核心 Span type（覆盖 agent run 全生命周期），加上已有 type 保持兼容：

```typescript
// 新增 type (POC-3)
export type SpanType =
  | 'agent_run'          // 已有: run 生命周期
  | 'adapter_call'       // 新增: Adapter 调用 (含 LLM)
  | 'tool_exec'          // 已有: 工具执行
  | 'llm_inference'      // 新增: LLM 推理 (adapter_call 的子 span)
  | 'artifact_write'     // 新增: 工件写入
  | 'plugin_call'        // 已有
  | 'approval'           // 已有
  | 'task_step'          // 已有
  | 'workflow_step'      // 已有
```

### 4.2 Span 属性定义

#### `agent_run` — Run 全生命周期

```typescript
interface AgentRunAttrs {
  'run.id': string
  'agent.id': string
  'conversation.id': string
  'agent.name': string
  'trigger.type': 'user_message' | 'cron' | 'subtask'
  'run.status': 'complete' | 'failed' | 'aborted'
  'run.error'?: string
  'run.token_total'?: number        // run 总 token 消耗
  'run.token_input'?: number
  'run.token_output'?: number
  'run.token_cache_read'?: number
}
```

#### `adapter_call` — Adapter 调用（含 LLM 交互）

```typescript
interface AdapterCallAttrs {
  'adapter.name': string             // e.g. 'claude-code', 'custom'
  'adapter.model': string            // e.g. 'claude-sonnet-4-20250514'
  'adapter.provider': string         // e.g. 'anthropic', 'deepseek'
  'adapter.endpoint'?: string        // base URL
  'llm.token_input'?: number
  'llm.token_output'?: number
  'llm.token_cache_read'?: number
  'llm.token_cache_creation'?: number
  'llm.duration_ms'?: number         // LLM 调用延迟
  'llm.error'?: string               // 如果 LLM 调用失败
}
```

#### `tool_exec` — 工具执行

```typescript
interface ToolExecAttrs {
  'tool.name': string                // e.g. 'fs_write', 'read_artifact'
  'tool.type': string                // e.g. 'filesystem', 'mcp', 'builtin'
  'tool.risk_level': 'low' | 'medium' | 'high'
  'tool.status': 'complete' | 'failed' | 'aborted'
  'tool.error'?: string
  'tool.duration_ms': number
  'tool.input_hash'?: string         // 工具输入 hash（关联 toolInvocations）
  'tool.invocation_id': string       // 关联 toolInvocations 表
  'tool.mcp.server_id'?: string      // 如果来自 MCP server
  'tool.input_summary'?: string      // 输入截断摘要（避免存储大 payload）
}
```

#### `llm_inference` — LLM 推理（adapter_call 的子 span）

```typescript
interface LlmInferenceAttrs {
  'llm.model': string
  'llm.provider': string
  'llm.duration_ms': number
  'llm.token_input': number
  'llm.token_output': number
  'llm.token_cache_read'?: number
  'llm.token_cache_creation'?: number
  'llm.round': number                // 第几轮 LLM 调用
  'llm.error'?: string
  'llm.stop_reason'?: string         // 'end_turn' | 'max_tokens' | 'stop_sequence' | 'error'
  'llm.input_length_chars'?: number  // prompt 长度（近似）
  'llm.output_length_chars'?: number  // 响应长度（近似）
}
```

#### `artifact_write` — 工件写入

```typescript
interface ArtifactWriteAttrs {
  'artifact.id': string
  'artifact.title': string
  'artifact.type': string            // e.g. 'code', 'markdown', 'image'
  'artifact.version': number
  'artifact.size_bytes'?: number
  'artifact.agent.id': string        // 写入的 agent
  'artifact.duration_ms': number
  'artifact.status': 'complete' | 'failed'
  'artifact.error'?: string
}
```

### 4.3 Span 树结构示例

```
agent_run (run_abc123)
 ├── adapter_call (turn 1 - user prompt)
 │    ├── llm_inference (round 1 - LLM response)
 │    │    └── tool_exec (fs_read - read file X)
 │    └── llm_inference (round 2 - tool result processing)
 │         └── tool_exec (read_artifact - read artifact)
 │              └── artifact_write (write summary.md)
 ├── adapter_call (turn 2 - follow-up)
 │    └── llm_inference (round 1)
 │         └── tool_exec (fs_write - save report)
 │              └── artifact_write (write report.pdf)
 └── adapter_call (turn 3 - finalize)
      └── llm_inference (round 1)
           └── tool_exec (archive - archive output)
                └── artifact_write (write archive.zip)
```

### 4.4 SpanRecord 完整接口（扩展后）

```typescript
export interface SpanRecord {
  // 树结构
  spanId: string
  traceId: string
  parentSpanId: string | null
  runId: string                       // 新增: 关联 agent_runs
  conversationId?: string             // 新增: 关联 conversations

  // Span 元数据
  name: string                        // 人类可读名称
  type: SpanType
  status: SpanStatus | null           // 'ok' | 'error' | 'cancelled'
  startTime: number                   // epoch ms
  endTime: number | null

  // 数据
  events: SpanEvent[]
  attributes: Attributes

  // 内存中构建子树，持久化后用作反序列化
  children: SpanRecord[]
}
```

---

## 5. 数据流详解

### 5.1 Trace 采集流

```
AgentRunner.run(agentId, input)
    │
    ├─ AgentRunner 开始执行
    │
    ├─ [HOOK] TraceHooks.onRunStart()
    │   → tracer.startSpan('agent_run', ..., parentSpanId=null)
    │   → set global context: currentTraceId = spanContext.traceId
    │
    ├─ AgentDispatcher 分派任务
    │
    ├─ [HOOK] TraceHooks.onAdapterCallStart()
    │   → tracer.startSpan('adapter_call', ..., parentSpanId=runSpanId)
    │   → 记录 adapterName, model 到 attributes
    │
    │   ├─ LLM 调用
    │   │   → [HOOK] TraceHooks.onLlmInferenceStart()
    │   │   → tracer.startSpan('llm_inference', ..., parentSpanId=adapterSpanId)
    │   │   → 记录 inputTokens, model
    │   │   → LLM 返回后 → endSpan + 记录 outputTokens, duration
    │   │
    │   ├─ LLM 返回 tool_calls
    │   │   └─ 对每个 tool_call:
    │   │       → [HOOK] TraceHooks.onToolExecStart()
    │   │       → tracer.startSpan('tool_exec', ..., parentSpanId=adapterSpanId)
    │   │       → 记录 toolName, input
    │   │       → 工具执行 → endSpan + 记录 status, duration, output
    │   │
    │   │       └─ 如果工具产生 artifact:
    │   │           → [HOOK] TraceHooks.onArtifactWriteStart()
    │   │           → tracer.startSpan('artifact_write', ..., parentSpanId=toolSpanId)
    │   │           → 记录 artifactId, type, title
    │   │           → 写入完成 → endSpan + 记录 size, duration
    │   │
    │   └─ [HOOK] TraceHooks.onAdapterCallEnd()
    │       → endSpan(adapterSpanId)
    │
    ├─ [HOOK] TraceHooks.onRunEnd()
    │   → endSpan(runSpanId)  // 根 span 结束
    │   → SpanBatchProcessor.enqueue(runSpanId)  // 整棵树入队
    │
    └─ SpanBatchProcessor 后台 flush:
        → TraceRepository.persistTrace(runSpanId)
        → INSERT INTO traces (run_id, trace_id, root_span_id, ...)
        → INSERT INTO trace_spans (...) 50 spans per batch
```

### 5.2 持久化流

```
Span 完成
    │
    ├─ TraceSpan.flush() 被调用
    │   (BatchProcessor 内部)
    │
    ├─ 收集所有完成的 span
    │
    ├─ 批量写入:
    │   db.insert(traces).values({ ... })
    │   db.insert(traceSpans).values([batch of spans])
    │
    ├─ 移除内存引用:
    │   this.spans.delete(spanId)
    │
    └─ 统计:
       spansPersisted += batch.length
```

### 5.3 Trace 查询流（前端打开 Observability tab）

```
前端的 Observability tab 加载
    │
    ├─ GET /api/v10/observability/runs?limit=50&offset=0
    │   → TraceRepository.listRunsWithTraces()
    │   → SELECT
    │       r.id, r.status, r.started_at, r.finished_at,
    │       t.trace_id, t.span_count, t.total_duration_ms,
    │       a.name AS agent_name,
    │       c.title AS conversation_title,
    │       u.input_tokens, u.output_tokens
    │     FROM agent_runs r
    │     LEFT JOIN traces t ON t.run_id = r.id
    │     LEFT JOIN agents a ON a.id = r.agent_id
    │     LEFT JOIN ...  -- cost etc.
    │     ORDER BY r.started_at DESC
    │   → 返回 run 列表（含 trace summary）
    │
    ├─ 用户点击某个 run
    │
    ├─ GET /api/v10/observability/traces/{runId}
    │   → TraceRepository.getTraceTree(runId)
    │   → SELECT * FROM trace_spans WHERE run_id = ? ORDER BY start_time ASC
    │   → 在服务端重建树结构（parentSpanId → children 映射）
    │   → 返回 SpanRecord 树 JSON
    │
    └─ 前端渲染 waterfall chart
```

### 5.4 失败根因分析流

```
用户查看失败 run 的 trace
    │
    ├─ GET /api/v10/observability/traces/{runId}?analyze=true
    │
    ├─ 服务端扫描所有 span:
    │   1. 查找所有 status='error' 的 span
    │   2. 按深度排序（最深的错误 span 是根因）
    │   3. 提取错误 span 的 attributes:
    │      - tool_exec: tool.name, tool.error
    │      - llm_inference: llm.error, llm.stop_reason
    │      - artifact_write: artifact.error
    │      - adapter_call: llm.error, adapter.name
    │   4. 聚合错误摘要
    │
    ├─ 返回:
    │   {
    │     trace: SpanRecord (完整树),
    │     analysis: {
    │       rootCauseSpanId: "span_xxx",
    │       rootCauseType: "tool_exec",
    │       rootCauseSummary: "Tool 'fs_write' failed with ENOENT: directory not found",
    │       errorCount: 3,
    │       errorSpans: [...]
    │     }
    │   }
    │
    └─ 前端：
       - 错误 span 以红色高亮
       - 根因 span 以橙色标记
       - sidebar 显示根因摘要
```

---

## 6. API 设计草案

### 6.1 新增数据库表

**`traces` 表 — 每 run 一条根 trace 元数据:**

```typescript
export const traces = sqliteTable('traces', {
  id: text('id').primaryKey(),
  runId: text('run_id')
    .notNull()
    .references(() => agentRuns.id, { onDelete: 'cascade' })
    .unique(),
  traceId: text('trace_id').notNull(),        // OpenTelemetry trace ID
  rootSpanId: text('root_span_id').notNull(),

  // 聚合字段（快速查询，避免全量 span 扫描）
  spanCount: integer('span_count').notNull().default(0),
  errorSpanCount: integer('error_span_count').notNull().default(0),
  totalDurationMs: integer('total_duration_ms').notNull().default(0),

  // 关联
  agentId: text('agent_id').references(() => agents.id),
  conversationId: text('conversation_id').references(() => conversations.id),

  // TTL
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at').notNull(),  // TTL 过期时间
})
```

**`trace_spans` 表 — 每条 span 一行:**

```typescript
export const traceSpans = sqliteTable(
  'trace_spans',
  {
    id: text('id').primaryKey(),
    traceId: text('trace_id').notNull(),       // 关联 traces.traceId
    runId: text('run_id')
      .notNull()
      .references(() => agentRuns.id, { onDelete: 'cascade' }),
    parentSpanId: text('parent_span_id'),

    // Span 元数据
    name: text('name').notNull(),
    type: text('type').$type<SpanType>().notNull(),
    status: text('status').$type<SpanStatus | null>(),
    startTime: integer('start_time').notNull(),
    endTime: integer('end_time'),
    durationMs: integer('duration_ms'),       // 预先计算

    // 结构化数据（JSON blob）
    attributes: text('attributes', { mode: 'json' }).$type<Attributes>(),
    events: text('events', { mode: 'json' }).$type<SpanEvent[]>(),

    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('idx_trace_spans_run_time').on(t.runId, t.startTime),
    index('idx_trace_spans_trace_time').on(t.traceId, t.startTime),
    index('idx_trace_spans_type').on(t.type),
    index('idx_trace_spans_status').on(t.status),
  ],
)
```

### 6.2 REST API 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| `GET` | `/api/v10/observability/runs` | 获取 run 列表（含 trace 摘要） |
| `GET` | `/api/v10/observability/runs?limit=50&offset=0&status=failed&agentId=xxx` | 过滤 |
| `GET` | `/api/v10/observability/runs/{runId}` | 单 run 详情 + trace 摘要 |
| `GET` | `/api/v10/observability/traces/{runId}` | 完整 trace 树 |
| `GET` | `/api/v10/observability/traces/{runId}?analyze=true` | trace + 根因分析 |
| `GET` | `/api/v10/observability/traces/{runId}/spans` | 扁平 span 列表 |
| `GET` | `/api/v10/observability/stats` | 全局统计（总 runs, 错误率, avg duration） |
| `GET` | `/api/v10/observability/stats?period=7d&agentId=xxx` | 按维度聚合 |

### 6.3 内部服务接口

```typescript
// ObservabilityService — POC 主入口
class ObservabilityService {
  listRuns(params: ListRunsParams): Promise<RunTraceSummary[]>
  getRunDetail(runId: string): Promise<RunTraceDetail | null>
  getTraceTree(runId: string): Promise<SpanRecord | null>
  getTraceWithAnalysis(runId: string): Promise<TraceWithAnalysis>
  getStats(params: StatsParams): Promise<ObservabilityStats>
}

// TraceRepository — 持久化层
class TraceRepository {
  persistTrace(runId: string, rootSpan: SpanRecord): Promise<void>
  persistSpans(spans: SpanRecordBatch[]): Promise<void>
  getTraceTree(runId: string): Promise<SpanRecord | null>
  getSpansByRun(runId: string): Promise<SpanRecord[]>
  getTraceRunSummary(runId: string): Promise<RunTraceSummary | null>
  listRunTraces(params: ListRunsParams): Promise<RunTraceSummary[]>
  getStats(params: StatsParams): Promise<ObservabilityStats>
  cleanExpiredTraces(): Promise<number>
}

// SpanBatchProcessor — 批量写入
class SpanBatchProcessor {
  enqueue(runId: string, rootSpan: SpanRecord): void
  flush(): Promise<void>
  start(): void
  stop(): void
}

// TraceHooks — 钩子注册
class TraceHooks {
  static register(tracer: TraceService): void
  static unregister(): void
}
```

### 6.4 聚合查询示例

```typescript
// listRuns — 带 trace 摘要的 run 列表
async function listRunTraces(params: {
  limit: number
  offset: number
  status?: string
  agentId?: string
}): Promise<RunTraceSummary[]> {
  return db
    .select({
      runId: agentRuns.id,
      status: agentRuns.status,
      startedAt: agentRuns.startedAt,
      finishedAt: agentRuns.finishedAt,
      agentId: agentRuns.agentId,
      agentName: agents.name,
      conversationTitle: conversations.title,
      traceId: traces.traceId,
      spanCount: traces.spanCount,
      errorSpanCount: traces.errorSpanCount,
      totalDurationMs: traces.totalDurationMs,
      totalTokens: agentRuns.usage,
    })
    .from(agentRuns)
    .leftJoin(traces, eq(traces.runId, agentRuns.id))
    .leftJoin(agents, eq(agents.id, agentRuns.agentId))
    .leftJoin(conversations, eq(conversations.id, agentRuns.conversationId))
    .where(params.status ? eq(agentRuns.status, params.status) : undefined)
    .orderBy(desc(agentRuns.startedAt))
    .limit(params.limit)
    .offset(params.offset)
}
```

### 6.5 配置 (`config/observability.yaml`)

```yaml
observability:
  enabled: true                       # 全局开关

  trace:
    flushIntervalMs: 500              # Flush 间隔
    batchSize: 50                     # 每批最大 spans 数
    maxSpansPerRun: 1000              # 单 run 最大 spans（截断保护）

  retention:
    defaultTTLDays: 30                # 默认保留 30 天
    maxTTLDays: 90                    # 最大保留时间
    cleanupIntervalMs: 3600000        # 清理任务运行间隔 (1h)

  sampling:
    rate: 1.0                         # POC 阶段 100%（后续可调）
```

---

## 7. 前端 UI 草图

### 7.1 路由结构

```
/v10/observability
  ├── 默认视图: Run 列表（表格）
  ├── ?runId=xxx: 显示该 run 的 trace waterfall
  └── ?analyze=true: 显示根因分析面板

/v10/observability/stats
  └── 聚合统计仪表盘
```

### 7.2 Run 列表视图

```
┌─────────────────────────────────────────────────────────────────────┐
│  Observability  [Filter ▼]        Q Search runs...   [?]           │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  Timeline: Last 30 days                   Agent: All  Status: All  │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────────┐│
│  │ Run ID    │ Agent     │ Status   │ Duration │ Spans │ Tokens  ││
│  ├──────────────────────────────────────────────────────────────────┤│
│  │ run_abc   │ Assistant │ ✅ ok    │ 12.3s    │ 24    │ 12,345  ││
│  │ run_def   │ Coder     │ ❌ fail  │ 3.1s     │ 8     │ 4,567   ││
│  │ run_ghi   │ Assistant │ ✅ ok    │ 8.7s     │ 17    │ 9,012   ││
│  │ run_jkl   │ Planner   │ ✅ ok    │ 45.2s    │ 52    │ 89,012  ││
│  │ run_mno   │ Coder     │ ⏹ cancel │ 1.5s     │ 6     │ 1,234   ││
│  │ ...       │           │          │          │       │         ││
│  └──────────────────────────────────────────────────────────────────┘│
│                                                    [1-50 of 234]   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### 7.3 Waterfall 详情视图

```
┌─────────────────────────────────────────────────────────────────────┐
│  ← Back to list   Run: run_abc   Agent: Assistant   12.3s  ✅      │
├─────────────────────────────────────────────────────────────────────┤
│                                    Duration                         │
│  Span Name                   0s    5s     10s    15s                │
│  ────────────────────────────┼──────┼──────┼──────┼──              │
│  ▶ agent_run (12.3s)        ████████████████████████               │
│    │                                                            │
│    ├─ ▶ adapter_call (5.2s)  ████████████                         │
│    │    │                                                      │
│    │    ├── llm_inference     ████████   ← round 1               │
│    │    ├── tool_exec         ░░░███     ← fs_read: ✅            │
│    │    └── llm_inference     ░░░██      ← round 2               │
│    │                                                            │
│    ├─ ▶ adapter_call (3.1s)  ░░░░░░░██████                       │
│    │    │                                                      │
│    │    ├── llm_inference     ░░░░░░░███                         │
│    │    ├── tool_exec         ░░░░░░░░░░██  ← fs_write: ❌       │
│    │    └── artifact_write    ░░░░░░░░░░░█  ← write failed      │
│    │                                                            │
│    └─ ▶ adapter_call (2.0s)  ░░░░░░░░░░░░████                    │
│         │                                                     │
│         └── llm_inference     ░░░░░░░░░░░░░███                  │
│                                                                     │
├─────────────────────────────────────────────────────────────────────┤
│  [Summary]  [Spans]  [Cost]  [Analysis]                            │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  Selected Span: tool_exec (fs_write)                                │
│  ┌──────────────────────────────────────────────────────────────────┐│
│  │  Status:   ❌ failed                                             ││
│  │  Duration: 2.3s                                                  ││
│  │  Tool:     fs_write                                              ││
│  │  Error:    ENOENT: no such file or directory, open '/data/x.md' ││
│  │  Risk:     medium                                                ││
│  │  Input:    { path: "/data/x.md", content: "<truncated>" }       ││
│  │                                                                  ││
│  │  Events:                                                         ││
│  │    - 12:34:56.789  tool_call created (callId: call_abc)         ││
│  │    - 12:34:57.012  fs_write started                             ││
│  │    - 12:34:59.112  fs_write failed: ENOENT                      ││
│  └──────────────────────────────────────────────────────────────────┘│
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### 7.4 根因分析视图（Analysis tab）

```
┌─────────────────────────────────────────────────────────────────────┐
│  [Summary]  [Spans]  [Cost]  [Analysis █]                          │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  Root Cause Analysis                                               │
│                                                                     │
│  ┌─── Root Cause ───────────────────────────────────────────────┐  │
│  │  ⚠ Span: tool_exec / fs_write                                │  │
│  │  Summary: Directory '/data/' not found before write attempt   │  │
│  │  Error:   ENOENT: no such file or directory, open '/data/x.md'│  │
│  │  Type:    tool_exec_error                                     │  │
│  │  Impact:  1 error span + 1 cascaded failure (artifact_write)  │  │
│  └───────────────────────────────────────────────────────────────┘  │
│                                                                     │
│  Error Spans (2 total):                                             │
│  ┌──────────────────────────────────────────────────────────────────┐│
│  │ 🟠 [DEPTH 2] tool_exec / fs_write         [run_abc 3.1s into]  ││
│  │ ⚪ [DEPTH 3] artifact_write / save result  [run_abc 3.1s into] ││
│  └──────────────────────────────────────────────────────────────────┘│
│                                                                     │
│  Trace Summary:                                                     │
│  ┌──────────────────────────────────────────────────────────────────┐│
│  │  Total duration:    12.3s                                       ││
│  │  Total spans:       24 (1 error, 0 cancelled)                   ││
│  │  Token consumed:    12,345 (input: 8,000 / output: 4,345)       ││
│  │  Estimated cost:    $0.37                                       ││
│  │  Agent:             Assistant (claude-sonnet-4-20250514)        ││
│  └──────────────────────────────────────────────────────────────────┘│
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### 7.5 统计仪表盘

```
┌─────────────────────────────────────────────────────────────────────┐
│  Observability  /  Stats                                           │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌─────────┐ │
│  │ Total Runs   │  │ Success Rate │  │ Avg Duration │  │ Avg Tok │ │
│  │ 1,234        │  │ 92.3%        │  │ 8.7s         │  │ 6,789   │ │
│  └──────────────┘  └──────────────┘  └──────────────┘  └─────────┘ │
│                                                                     │
│  Runs per Day (last 14d)                                           │
│  ┌──────────────────────────────────────────────────────────────────┐│
│  │  ██ █████ ██ ████ ██████ ██ █████ ██████ ███ ███████ ██ █████ ││
│  └──────────────────────────────────────────────────────────────────┘│
│                                                                     │
│  Top Errors (last 7d)                                              │
│  ┌──────────────────────────────────────────────────────────────────┐│
│  │  tool_exec (ENOENT)            ████████████████  42 times       ││
│  │  llm_inference (timeout)       ██████████         23 times      ││
│  │  artifact_write (disk full)    █████               12 times     ││
│  │  adapter_call (auth error)     ████                10 times     ││
│  └──────────────────────────────────────────────────────────────────┘│
│                                                                     │
│  Agent Performance                                                 │
│  ┌──────────────────────────────────────────────────────────────────┐│
│  │  Agent       │ Runs  │ Success │ Avg Dur │ Avg Cost             ││
│  ├──────────────────────────────────────────────────────────────────┤│
│  │  Assistant   │ 567   │ 95.2%   │ 6.2s    │ $0.28                ││
│  │  Coder       │ 345   │ 88.1%   │ 15.3s   │ $0.52                ││
│  │  Planner     │ 234   │ 91.5%   │ 45.2s   │ $1.34                ││
│  │  Reviewer    │ 88    │ 96.6%   │ 4.1s    │ $0.15                ││
│  └──────────────────────────────────────────────────────────────────┘│
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 8. 开销控制策略

### 8.1 开销来源分析

| 来源 | 预估影响 | 缓解措施 |
|------|---------|---------|
| `startSpan()` 内存分配 | < 0.1 ms | 对象池重用 SpanRecord |
| `endSpan()` 状态记录 | < 0.1 ms | 仅更新 Map + 标记 |
| `addEvent()` 事件追加 | ~ 0.05 ms | 限制每 span 最大 events（默认 20） |
| **SpanBatchProcessor.flush()** | ~ 0.5-2 ms (异步) | 不影响主流程，IO 在后台 |
| 属性序列化 | < 0.1 ms | 运行时已序列化（Drizzle JSON mode） |
| Map 查询 (get/delete) | < 0.01 ms | O(1) hash，少量 span |

### 8.2 基准测试计划

```
基准测试场景:
  A. 无 trace 插桩的 run (baseline)
  B. 有 trace 插桩的 run (full spans)
  C. 有 trace 插桩 + 批量 flush (生产模式)

测量指标:
  - end-to-end run duration
  - P50 / P95 / P99 latency
  - CPU 增量 (%)
  - 内存增量 (MB)

目标: B 相对于 A 的增量 < 5%
      C 相对于 B 的增量 < 1% (异步 flush 几乎不增加)
```

### 8.3 保护措施

| 措施 | 配置 | 触发条件 |
|------|------|---------|
| 最大 span 数截断 | `maxSpansPerRun: 1000` | 超过时停止创建新 span（但根 span 保持完成） |
| 最大属性大小 | 每个 attribute value < 1KB | 超过时 truncate |
| 事件数量上限 | `maxEventsPerSpan: 20` | 超过时 drop 后续事件 |
| Write timeout | `flushTimeoutMs: 2000` | 超过时 drop 当前 batch（下次 flush 重试） |
| 全局开关 | `observability.enabled: true` | 关闭时零开销（Tracer 无操作） |

---

## 9. TTL 过期策略

### 9.1 过期模型

```typescript
// 每行 trace 数据写入时设定 expiresAt
expiresAt = createdAt + retentionTTL

// 定时清理任务
async function cleanExpiredTraces(): Promise<number> {
  const now = Date.now()

  // 1. 删除过期 traces
  const deletedTraces = await db
    .delete(traces)
    .where(lt(traces.expiresAt, now))
    .returning({ id: traces.id })

  // 2. 删除过期 spans (CASCADE 通常自动处理，但双写保险)
  if (deletedTraces.length > 0) {
    const traceIds = deletedTraces.map(t => t.id)
    await db
      .delete(traceSpans)
      .where(inArray(traceSpans.traceId, traceIds))
  }

  return deletedTraces.length
}
```

### 9.2 TTL 配置

| 配置项 | 默认值 | 说明 |
|--------|--------|------|
| `retention.defaultTTLDays` | 30 | 默认保留天数 |
| `retention.maxTTLDays` | 90 | 最大允许配置 |
| `retention.cleanupIntervalMs` | 3,600,000 | 清理任务运行间隔（1h） |

### 9.3 清理策略

```
┌─ 定时任务 (每 1 小时) ──────────────────────────────────────┐
│                                                             │
│  cleanExpiredTraces()                                       │
│    │                                                       │
│    ├─ SELECT COUNT(*) FROM traces WHERE expiresAt < now     │
│    │  -> 如果 < 1000 行，直接 DELETE                         │
│    │  -> 如果 >= 1000 行，分批删除（每批 500，间隔 100ms）      │
│    │                                                       │
│    ├─ VACUUM?                                               │
│    │  -> POC 不自动 VACUUM（SQLite 自动回收页面空间有限）       │
│    │  -> 如果碎片率 > 20%，记录日志（不自动 VACUUM）            │
│    │                                                       │
│    └─ 记录清理结果：{ deletedCount, durationMs, nextRun }   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 9.4 磁盘空间估算

| 项目 | 估算 |
|------|------|
| 每 run 平均 span 数 | 20-50 |
| 每 span 平均存储 | ~0.5-2 KB |
| 每 run trace 总存储 | ~10-100 KB |
| 每日 run 数估算 | 500-2000 |
| 每日 trace 存储增量 | ~5-200 MB |
| 30 天总量 | ~150 MB-6 GB |
| POC 预期大小 | < 500 MB（开发环境远低于此） |

---

## 10. 风险识别

### 10.1 已知风险

| # | 风险 | 级别 | 缓解措施 |
|---|------|------|---------|
| R1 | **Trace 开销 > 5%** - 插桩 + 持久化超过 latency budget | 🔴 **高** | 异步 batch flush + 指标截断保护；POC 失败条件明确 > 10% 即 kill |
| R2 | **SQLite 写入成为瓶颈** - 高频 span 写入导致主线程卡顿 | 🟠 **中** | BatchProcessor 使用独立 timer 异步 flush，不阻塞主流程 |
| R3 | **Trace 树过大** - 复杂 run 产生 > 1000 spans，前端渲染卡 | 🟠 **中** | maxSpansPerRun 截断 + 前端虚拟滚动 + lazy load 深层子 span |
| R4 | **内存泄漏** - 活跃 span Map 未正确清理 | 🟠 **中** | dispose() 确保所有 span 完成后自动清理；加上 setInterval 健康检查 |
| R5 | **成本关联不可靠** - billingCostRecords 可能缺少某些 run | 🟡 **低** | LEFT JOIN + 前端显示 null；非强制要求 |
| R6 | **崩溃导致未 flush span 丢失** - 最近一批 span 未写入 DB | 🟡 **低** | POC 级别可接受；可通过 process.on('exit') 钩子尝试 final flush |
| R7 | **TTL 清理影响主库性能** - 大量 DELETE 触发 SQLite 锁 | 🟡 **低** | 分批删除 + 间隔；清理期间后端仍可查询 |
| R8 | **V9 兼容性风险** - Trace hook 可能干扰现有 run 流程 | 🟠 **中** | 默认 enabled: false；hook 注册在现有 eventBus 事件之上，不修改 AgentRunner 核心逻辑 |
| R9 | **前端 waterfall 渲染性能** - > 100 spans 时交互卡顿 | 🟠 **中** | 使用轻量 canvas/SVG 替代 DOM-heavy 渲染；tree 虚拟化 |

### 10.2 失败条件

| # | 条件 | 评估方式 |
|---|------|---------|
| F1 | Trace 开销超过 10% of run latency | A/B 基准测试（无 trace vs 全量 trace） |
| F2 | Trace 存储增长超过 2x run data | 对比 agentRuns 行大小 vs trace_spans 行大小 |
| F3 | Trace 可视化对 > 100 spans 的 run 不可用 | 前端加载 + 交互延迟测试 |
| F4 | Trace 无法与 V9 成本归因记录关联 | JOIN 测试：trace ↔ billingCostRecords 一致性验证 |

### 10.3 设计约束

1. **V9 完全向后兼容** - 默认 `observability.enabled: false`，不修改 AgentRunner 核心逻辑
2. **开销可观测** - Trace 本身开销必须可度量（benchmark 门）
3. **异步写入** - 不阻塞主 run 流程
4. **TTL 可配置** - 保留策略是运行时配置，不是编译时常量
5. **零新外部依赖** - 仅使用已有的 `@opentelemetry/api` + SQLite（Drizzle）
6. **前端轻量** - 不使用 heavy chart lib（D3.js / Chart.js），使用原生 React + SVG

---

## 11. 工作量估算

### 11.1 按任务分解

| # | 任务 | 组件 | 估算 (人天) | 风险 |
|---|------|------|------------|------|
| T1 | **TraceService 扩展** - 新增 SpanType、SpanRecord 字段、持久化支持 | `trace-service.ts` | 1.5 | 低 |
| T2 | **SpanBatchProcessor** - 异步批量 flush、队列管理 | `batch-processor.ts` | 2 | 🟠 flush 时机调优 |
| T3 | **DB schema** - traces 表 + trace_spans 表 + 索引 + 迁移 | `schema.ts` + `trace-repository.ts` | 1.5 | 低 |
| T4 | **TraceHooks 插桩** - AgentRunner / Adapter / ToolExec / Artifact 钩子 | `trace-hooks.ts` | 3 | 🔴 需深入理解现有执行流程 |
| T5 | **ObservabilityService** - 聚合查询、trace 树重建、根因分析 | `observability/service.ts` | 2.5 | 🟠 树重建逻辑 |
| T6 | **REST API** - 端点 + 参数 + JSON 响应 | `api/v10/observability/` | 1.5 | 低 |
| T7 | **Trace -> Cost 关联** - JOIN billingCostRecords + 测试 | `observability/service.ts` | 1 | 低 |
| T8 | **TTL 定时清理** - 定时任务 + 分批删除 | `trace-repository.ts` + cron | 1 | 低 |
| T9 | **前端 Run List 组件** - 表格 + 筛选 + 分页 | `v10/observability/page.tsx` | 2 | 🟡 复用 V8Shell |
| T10 | **前端 Waterfall 组件** - 交互式瀑布图 + span 详情面板 | 前端组件 | 3.5 | 🔴 自定义渲染 |
| T11 | **前端 Stats 仪表盘** - 聚合统计 + 图表 | `v10/observability/stats/` | 1.5 | 🟡 图表库选择 |
| T12 | **基准测试** - 开销验证 A/B test | `scripts/trace-benchmark.ts` | 1.5 | 低 |
| T13 | **E2E 测试** - 完整 trace 入库 -> API -> 前端渲染 | 测试 | 2 | 🟠 依赖前端 |
| T14 | **V9 回归测试** - 确保现有功能无退化 | 测试 | 1 | 低 |
| - | **总估算** | | **24.5 人天** | ~2-3 sprints |

### 11.2 实施顺序建议

```
Phase 1 -- 基础架构 (7 人天)
  T3 (DB schema) -> T1 (TraceService 扩展) -> T2 (BatchProcessor) -> T5 (Service skeleton)

Phase 2 -- 插桩 & 采集 (6 人天)
  T4 (TraceHooks) -> T7 (Cost 关联) -> T12 (Benchmark) -> 验证开销 < 5%

Phase 3 -- API & Backend (4 人天)
  T6 (REST API) -> T8 (TTL cleanup) -> T5 完善 (根因分析)

Phase 4 -- 前端 (7 人天)
  T9 (Run list) -> T10 (Waterfall) -> T11 (Stats)

Phase 5 -- 测试 & 验证 (3 人天)
  T13 (E2E) -> T14 (Regression)

Buffer: 3 人天 (前端 waterfall 迭代、插桩调试、基准测试调优)
```

### 11.3 关键依赖

| 依赖 | 状态 | 说明 |
|------|------|------|
| V9 `agentRuns` 表 | ✅ 已发货 | 存储 run status/usage，JOIN 基础 |
| V9 `toolInvocations` 表 | ✅ 已发货 | 工具调用详情，与 tool_exec span 关联 |
| V9 `billingCostRecords` 表 | ✅ 已发货 | 成本记录，per-trace cost 关联 |
| V9 `eventBus` | ✅ 已发货 | 订阅 run.start/end 事件，钩子注册点 |
| V9 `adapter` 接口 | ✅ 已发货 | LLM 调用接口，适配器调用前后插桩点 |
| `TraceService` (已存在) | ✅ 已存在 | `src/server/trace/trace-service.ts`，需扩展 |
| `@opentelemetry/api` | ✅ 已安装 | 已有依赖，用于 span 创建 |
| `@opentelemetry/sdk-trace-base` | ✅ 已安装 | 已有依赖，exporter |
| `@opentelemetry/exporter-trace-otlp-http` | ✅ 已安装 | 已有依赖（仅调试使用） |

### 11.4 现有资产可复用分析

| 现有代码 | 复用方式 | 节省人天 |
|---------|---------|---------|
| `src/server/trace/trace-service.ts` | 核心 span 生命周期免重写 | ~2 天 |
| `src/server/trace/trace-export.ts` | OTLP exporter 配置（调试用） | ~0.5 天 |
| `src/server/event-bus.ts` | 提供 event 订阅机制 | ~0.5 天 |
| `src/db/schema.ts` (toolInvocations, agentRuns) | JOIN 基础，无需重复定义 | ~1 天 |
| V8Shell / V9Shell UI 组件 | 前端布局 + 风格复用 | ~1 天 |

---

## 12. 验收标准映射

| POC Backlog 标准 | 设计覆盖 | 验证方式 |
|------------------|---------|---------|
| S1: 每个 agent run 产生 trace (adapter_call, tool_exec, llm_inference, artifact_write) | §4 Span 定义 + §5.1 采集流 | 跑一个 run 后查 `trace_spans` 表，检查 4 种 type 全部出现 |
| S2: Traces 在新 Observability tab 中以 waterfall chart 展示 | §7.3 Waterfall 详情视图 | 打开 /v10/observability?runId=xxx，确认瀑布图渲染 |
| S3: Trace 开销 < 5% of total run latency | §8 开销控制策略 + §8.2 基准测试计划 | 运行基准测试脚本（A/B 对比），确认 delta < 5% |
| S4: 失败 run 可仅从 trace 定位根因 | §5.4 失败根因分析流 + §7.4 分析视图 | 制造失败 run，从 trace 页面定位根因 span，确认与实际错误一致 |
| S5: Token 消耗和成本 per-trace 关联 | §2 D6 runId JOIN + §6.4 查询示例 | 查看 trace 详情页的 Cost tab，确认金额与 billing 记录一致 |
| S6: Traces 按可配置保留策略过期 | §9 TTL 过期策略 | 设置 TTL=1 分钟，等 2 分钟后确认清理任务删除了过期数据 |

---

## 附录: 关键源码路径

| 文件 | 说明 |
|------|------|
| `src/server/trace/trace-service.ts` | TraceService 核心 span 管理 (扩展) |
| `src/server/trace/trace-export.ts` | OTLP/Console exporter (调试用) |
| `src/server/trace/batch-processor.ts` | SpanBatchProcessor 异步批量写入 (新增) |
| `src/server/trace/trace-repository.ts` | TraceRepository Drizzle CRUD (新增) |
| `src/server/trace/trace-hooks.ts` | TraceHooks AgentRunner/Adapter 插桩 (新增) |
| `src/server/v10/observability/service.ts` | ObservabilityService 聚合查询 (新增) |
| `src/db/schema.ts` | 数据库 schema (新增 traces + trace_spans 表) |
| `src/app/api/v10/observability/` | REST API 端点 (新增) |
| `src/app/v10/observability/` | 前端 Observability 页面 + Waterfall 组件 (新增) |
| `src/server/event-bus.ts` | 事件总线 (复用) |
| `src/server/agent-runner-execution.ts` | AgentRunner 执行器 (插桩点) |
| `src/server/run-service.ts` | Run 生命周期服务 (事件发布) |
| `src/server/artifact-service.ts` | 工件服务 (artifact_write 插桩点) |
| `scripts/trace-benchmark.ts` | 基准测试脚本 (新增) |
| `src/server/trace-v2/trace-collector.ts` | TraceCollector v2 DB 持久化写入器 (新增) |
| `src/server/trace-v2/index.ts` | TraceCollector 单例 + EventBus 订阅 (新增) |

---

## 13. 单元测试覆盖 — TraceCollector

| 文件 | 位置 |
|------|------|
| 测试文件 | `src/server/trace-v2/__tests__/trace-collector.test.ts` |

### 13.1 测试用例清单 (17 用例)

| # | 测试分组 | 测试用例 | 说明 |
|---|---------|---------|------|
| 1 | `startTrace` | 创建 trace + root span 入队 | 验证 pendingCount 为 2，traceId 格式为 `trace_` 前缀 |
| 2 | `startTrace` | 每次调用返回唯一的 traceId | 两次调用返回不同 ID |
| 3 | `startSpan` | 创建 child span 并关联 parentSpanId | 验证 pending 增长 3 项，spanId 格式为 `span_` 前缀 |
| 4 | `startSpan` | null parentSpanId (root span) | startTrace 生成 root span 验证 |
| 5 | `endSpan` | 更新状态和 duration | 调用 endSpan 后 pending 增加 1 条更新记录 |
| 6 | `endSpan` | 未知 spanId 的 warn 日志 | 调用 console.warn 并返回 |
| 7 | `endSpan` | error 状态 + errorMessage | 传递 `'error'` 状态和错误消息 |
| 8 | `endTrace` | 更新状态和 totalDurationMs | pending 增长 1 条 trace 更新 |
| 9 | `endTrace` | 未知 traceId 的 warn 日志 | 调用 console.warn 并返回 |
| 10 | `endTrace` | failed 状态 + duration | 验证 failed 状态更新 |
| 11 | `flush` | 空队列不操作 DB | pending 为 0 时不调用 db.insert |
| 12 | `flush` | 写入 pending 数据到 DB | 调用 startTrace 后 flush，验证 db.insert 被调用 |
| 13 | `flush` | DB 失败时重新入队 | insert 抛出错误后 pending 恢复 |
| 14 | auto-flush | 达到 50 条阈值触发自动写入 | 25 次 startTrace (50 items) 后自动触发 flush |
| 15 | `pendingCount` | 新 collector 返回 0 | 验证初始状态 |
| 16 | `start/stop` | 不重复启动 timer | 两次 start() 只创建一个 setInterval |
| 17 | `start/stop` | stop 清除 timer | 验证 clearInterval 被调用 |

### 13.2 Mock 策略

- `@/db/client` 模块整体 mock：`db.insert` / `db.update` 返回可控的链式 mock
- `vi.useFakeTimers()` 控制时间推进（测试 duration 计算）
- `console.warn` spy 验证错误路径

### 13.3 运行方式

```bash
cd E:\bitdance-agenthub
pnpm test --run src/server/trace-v2/__tests__/trace-collector.test.ts
```

### 13.4 验证结果

- `tsc --noEmit` ✅ 通过
- 17/17 测试用例 ✅ 通过
- 全量 198 个测试文件 (950 tests) 无回归 ✅
