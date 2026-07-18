# POC-3 基线分析 — 盘点事件/SSE/用量/执行链路

> 分析日期：2026-07-18  
> 分析范围：src/server/event-bus.ts, src/app/api/stream/route.ts, src/server/trace/,  
>           src/app/api/usage/summary/route.ts, src/server/agent-runner-execution.ts,  
>           src/server/v9/cost/

---

## 1. 事件总线 — `src/server/event-bus.ts`

### 接口摘要

| 方法 | 签名 | 描述 |
|------|------|------|
| `publish` | `(event: StreamEvent) => void` | 将事件推送到进程中所有订阅者 |
| `subscribe` | `(listener: (event: StreamEvent) => void) => () => void` | 注册监听器，返回取消订阅函数 |

**设计要点：**
- 单例模式，借 `globalThis.__agenthubEventBus` 跨 Next.js HMR 保活
- 底层使用 Node.js `EventEmitter`，`setMaxListeners(0)` 避免长连接场景下 Listeners 警告
- 通信协议：`StreamEvent` 联合类型（定义于 `src/shared/types.ts`），涵盖 30+ 事件类型

**事件类型清单（StreamEvent）：**
```
run.start, run.end, run.usage,
message.start, message.end, message.usage, message.added, message.removed,
part.start, part.delta, part.end,
tool.call, tool.result,
artifact.create, artifact.update,
deploy.status,
dispatch.plan.pending, dispatch.plan.resolved, dispatch.plan,
dispatch.start, dispatch.end, dispatch.task_queued,
task.event,
handoff.pending, handoff.resolved,
fs_write.pending, fs_write.resolved,
bash_command.pending, bash_command.resolved,
mcp_tool_approval.pending, mcp_tool_approval.resolved,
ask_user.pending, ask_user.resolved,
heartbeat,
skill.matched, memory.injected, retro.generated
```

**消费方：**
- `src/server/agent-runner-runtime.ts` — `consumeStream()` 消费 adapter 流并通过 `eventBus.publish()` 转发
- `src/server/run-service.ts` — 发布 run.start/run.end/run.pause/run.resume
- `src/server/agent-runner-execution.ts` — 发布 dispatch.start/dispatch.end 等调度事件
- `src/server/agent-runner.ts` — 发布 artifact.create 等
- `src/app/api/stream/route.ts` — 通过 `eventBus.subscribe()` 推 SSE

### 复用/新增决策

| 项 | 决策 | 理由 |
|----|------|------|
| EventBus 单例 | **复用** | 进程内事件核心枢纽，V10 只需新增事件类型 |
| StreamEvent 联合类型 | **扩展** | 在现有联合类型上新增 V10 专属事件 |

---

## 2. SSE Stream — `src/app/api/stream/route.ts`

### 接口摘要

**端点：** `GET /api/stream`

| 行为 | 描述 |
|------|------|
| 连接时推送 | `{ type: 'connected', timestamp }` |
| 实时事件推送 | 通过 `eventBus.subscribe()` 接收所有 StreamEvent 并按 SSE 格式转发 |
| 心跳 | 每 15s 推送 `{ type: 'heartbeat', timestamp }` |
| 断连清理 | 监听 `req.signal.abort` → 清除心跳定时器 + 取消订阅 + 关闭流 |
| 恢复触发 | 每次连接时调用 `recoverQueuedNativeDispatchTasks()` 恢复排队调度任务 |

**响应头：**
```
Content-Type: text/event-stream; charset=utf-8
Cache-Control: no-cache, no-transform
Connection: keep-alive
X-Accel-Buffering: no
```

**数据格式：** `data: <JSON>\n\n`

### 复用/新增决策

| 项 | 决策 | 理由 |
|----|------|------|
| SSE endpoint | **复用** | 现有全局 SSE 端点使用 conversationId 分发，架构无问题 |
| heartbeat/断连 | **复用** | 稳定性机制成熟 |

---

## 3. Trace 服务 — `src/server/trace/`

### 3.1 TraceService (`trace-service.ts`)

**Span 类型：** `'agent_run' | 'tool_call' | 'plugin_call' | 'approval' | 'task_step' | 'workflow_step'`

**接口摘要**

| 方法 | 签名 | 描述 |
|------|------|------|
| `startSpan` | `(name, type, parentSpanId?, extraAttrs?) => spanId` | 创建 span，可选嵌套父 span |
| `endSpan` | `(spanId, status)` | 结束 span，设置状态 ok/error/cancelled |
| `addEvent` | `(spanId, eventName, attrs?)` | 向 span 添加事件注解 |
| `getTrace` | `(spanId) => SpanRecord` | 获取以该 span 为根的完整 trace 树 |
| `dispose` | `() => void` | 清空所有活跃 span（force-end 未完成 span） |

**设计要点：**
- 基于 OpenTelemetry API (`@opentelemetry/api`) — 标准 trace 语义
- 内部维护 `Map<string, ActiveSpan>` 内存记录 + 父/子关系树
- 支持通过 OTLP 或 Console exporter 导出 trace
- **单进程内存存储** — SpanRecord 不持久化到 DB

### 3.2 Trace Export (`trace-export.ts`)

| 组件 | 描述 |
|------|------|
| `createConsoleExporter()` | 控制台调试输出 |
| `createOtlpExporter(config?)` | OTLP HTTP 导出（默认 `http://localhost:4318/v1/traces`） |
| `buildTraceResource(serviceName?)` | 构造 Resource 标识（默认 `agenthub`） |
| `createTraceProcessors(config?)` | 根据配置返回处理器数组 |

### 复用/新增决策

| 项 | 决策 | 理由 |
|----|------|------|
| TraceService | **新增 V10 TraceService** | 现有 trace 基于 OpenTelemetry 但功能有限（纯内存、无持久化、无流式 trace 推送），V10 需要 DB 持久化 + 实时 SSE 推 trace。可利用现有 OTel 语义作为基础，但核心实现需重写 |
| trace-export.ts | **复用** | OTLP 导出和 Resource 构建可保留 |
| SpanRecord 结构 | **借鉴** | 树形 span 记录格式可演进为 V10 的 TraceRecord |

---

## 4. 用量汇总 — `src/app/api/usage/summary/route.ts`

### 接口摘要

**端点：** `GET /api/usage/summary`

**返回结构（UsageSummary）：**
```typescript
{
  today: UsageBucket,
  week: UsageBucket,
  allTime: UsageBucket,
  topConversations: Array<{ id, title, totalTokens, runs, updatedAt }>,
  byAgent: Array<{ agentId, name, totalTokens, runs }>,
  byModel: Array<{ model, totalTokens, runs }>
}
```

**UsageBucket 字段：** `inputTokens, outputTokens, cacheReadTokens, cacheCreationTokens, totalTokens, runs`

**实现方式：**
- 扫全表 `agentRuns`，过滤 `usage IS NOT NULL`
- 内存聚合按 today/week/allTime 分桶
- Top-10 conversations, per-agent, per-model 排序
- 无分页 / 无时间范围参数（固定 today/week/allTime）

### 复用/新增决策

| 项 | 决策 | 理由 |
|----|------|------|
| /api/usage/summary | **复用+增强** | token 用量聚合功能可用。V10 可增加 cost 维度聚合、time range 参数、分页 |
| 全表扫描策略 | **需优化** | 数据量大时全表扫 `agentRuns` 有性能风险，V10 可加物化视图或增量聚合 |

---

## 5. Run 生命周期事件 — `src/server/agent-runner-execution.ts`

### 接口摘要

**核心导出函数：**

| 函数 | 描述 |
|------|------|
| `executeOrchestratorRun()` | Orchestrator 三阶段执行：PLAN → EXECUTE DAG → AGGREGATE |
| `normalizeRemediationPlanItem()` | 治理模式下只读任务的归一化 |

**执行链路发布的事件：**

| 事件类型 | 发布位置 | 触发条件 |
|----------|----------|----------|
| `dispatch.plan` | `executeOrchestratorRun` | plan 被 approve 后 |
| `dispatch.task_queued` | `executeDag` | 子任务入队 dispatch_tasks 表 |
| `dispatch.start` | `runChildTaskAttempt` 中 | 子 run 启动 |
| `dispatch.end` | `publishDispatchEnd` | 子任务完成/失败/跳过/中止 |
| `task.event` (各种) | `ensureQueuedDispatchTasks`, `runChildTaskAttempt` | 任务状态变化：created → assigned → started → completed/failed |
| `artifact.create` | `maybeCreateProjectArtifact` | 子任务产出项目 artifact |

**辅助服务调用：**
- `eventBus.publish()` — 所有事件经事件总线
- `task-event-service.ts` — DB 持久化 task event，带 CAS 乐观锁
- `dispatch-plan.ts` — plan 编译与校验
- `agent-runner-runtime.ts` — `consumeStream()` 消费 adapter 事件流

### 复用/新增决策

| 项 | 决策 | 理由 |
|----|------|------|
| Orchestrator 执行框架 | **复用** | PLAN-DAG-AGGREGATE 三阶段适用 V10，只需扩展 trace 钩子 |
| task-event-service | **复用** | TaskEvent 持久化 + CAS 锁成熟可靠 |
| dispatch 事件类型 | **扩展** | 新增 V10 的 span/usage/trace 事件类型到现有发布点 |

---

## 6. V9 Cost Attribution — `src/server/v9/cost/`

### 目录结构

```
src/server/v9/cost/
  index.ts                    — re-export
  cost-boundary-gate.ts       — feature flag gate (v9CostBoundaryEnabled)
  cost-boundary-service.ts    — 核心服务 (831 行)
  cost-boundary-service.test.ts — 测试 (15638 字节)
```

### 6.1 CostBoundaryGate (`cost-boundary-gate.ts`)

Feature flag gate：
- `v9CostBoundaryEnabled` — V9 cost boundary 功能开关
- `v8CommercializationEnabled` — V8 商业化开关
- 支持 `AGENTHUB_V9_GATE_OVERRIDES` env 进行运行时覆盖

### 6.2 CostBoundaryService (`cost-boundary-service.ts`)

**核心类型：**

| 类型 | 描述 |
|------|------|
| `CostBoundaryUsageEvent` | 单次 usage 事件（executionId, bindingKey, projectId, partnerId, capabilityId, quantity, unit, 预算状态, 计费状态...） |
| `CostBoundaryBudgetDecision` | 预算决策（within_budget / near_budget / blocked_by_policy） |
| `CostBoundaryAttribution` | 成本归因（amountMicros, currency, attributionRule, 附带验证/审计状态） |
| `CostBoundaryLineage` | 事件溯源链（usageEvent → budgetDecision → attribution → evidence + audit） |
| `CostBoundarySnapshot` | 完整快照（scope + query + 所有子对象 + 引用源 + 聚合统计） |

**构建流程：**
```
getCostBoundarySnapshot(scope, query)
  → listProjectWorkspaceItems()         // 项目列表
  → getFederatedExecutionSnapshot()     // federated execution 数据
  → getCommercializationView()         // 商业化/预算数据
  → listProjectApprovals()             // 审批记录
  → listFederationPartners()           // 合作伙伴
  → buildCostBoundarySnapshot()        // 构建 UsageEvents → BudgetDecisions → CostAttributions → Lineage
```

**数据流：** 执行执行 `→` usage event `→` budget check `→` cost attribution `→` lineage 溯源

### 6.3 底层 Billing 层 (`src/server/billing/`)

| 文件 | 描述 |
|------|------|
| `cost-meter.ts` | V4 POC-5 遗留：内存 CostMeter 单例，recordUsage / getTenantCost / getProjectCost / getAgentCost / getAttribution |
| `cost-attribution-v2.ts` | V2 成本归因算法 |
| `billing-ledger-service.ts` | 账本服务 |
| `budget-guard.ts` | 预算守卫 |

### 复用/新增决策

| 项 | 决策 | 理由 |
|----|------|------|
| CostBoundaryService 结构 | **借鉴** | 快照构建模式（分层组装）可用于 V10 trace/usage 聚合，但 V9 聚焦 federated/commercialization，V10 需简化 |
| cost-meter.ts | **可参考** | V4 内存版 CostMeter 可做 V10 原型，但生产需 DB 持久化 |
| V9 CostBoundary | **不直接复用** | V9 专注于跨组织成本归因与溯源，V10 是单组织 trace + cost + usage 统一视图 |

---

## 7. 执行链路全景 — 事件流回顾

```
  Adapter Stream
       │
       ▼
agent-runner-runtime.ts: consumeStream()
       │ (eventBus.publish)
       ▼
   EventBus ───────────────────────────────► SSE /api/stream
       │                                       ↓
       │                                   ReadableStream → Response
       │
       ├─► agent-runner-runtime-persistence.ts: persistEvent() → DB (messages, agentRuns)
       │
       ├─► run-service.ts: publishRunStart / publishRunEnd / pauseRun / resumeRun
       │
       ├─► agent-runner-execution.ts: orchestration DAG lifecycle
       │      ├─ dispatch.plan / dispatch.start / dispatch.end / dispatch.task_queued
       │      └─ task.event (via task-event-service.ts → dispatch_tasks + task_events 表)
       │
       ├─► agent-runner.ts: artifact.create / queued dispatch lifecycle
       │
       └─► notify-service.ts: broadcastToMatchingChannels (run.complete / run.failed)
```

---

## 8. 复用占比估算

| 层 | 估算复用率 | 说明 |
|----|-----------|------|
| EventBus (事件总线) | **100% 复用** | 核心中枢不变，只新增事件类型 |
| SSE Stream /api/stream | **100% 复用** | endpoint 和心跳机制无需改动 |
| StreamEvent 联合类型 | **80% 复用 + 20% 扩展** | 30+ 现有事件类型保留，新增 V10 trace/usage 事件 |
| TraceService (OTel) | **30% 复用** | OTel 语义和导出配置可复用，但核心实现需重写（DB 持久化 + 流式推送） |
| agent-runner-execution 链路 | **90% 复用** | 执行框架不变，trace 发布点扩展 |
| agent-runner-runtime (consumeStream) | **100% 复用** | adapter 流消费逻辑不变 |
| agent-runner-runtime-persistence | **90% 复用** | 事件持久化逻辑不变，新增 trace event 存储 |
| task-event-service | **100% 复用** | TaskEvent 持久化 CAS 锁不变 |
| /api/usage/summary | **70% 复用 + 30% 增强** | token 聚合逻辑可复用，需加 cost + 分页 + range |
| V9 CostBoundaryService | **40% 借鉴** | 快照构建模式和归因结构可参考，但 scope 完全不同 |
| billing/cost-meter.ts | **50% 启发** | 内存版原型思路可借鉴，生产需 DB 持久化 |

**整体复用/借鉴占比：约 75% 复用 + 15% 扩展增强 + 10% 新增**

---

## 9. 关键接口汇总

| 组件 | 路径 | 消费方 | 关键依赖 |
|------|------|--------|----------|
| EventBus | `src/server/event-bus.ts` | SSE stream, 所有 publish 方 | StreamEvent 类型 |
| SSE Stream | `src/app/api/stream/route.ts` | 前端实时订阅 | EventBus.subscribe |
| TraceService | `src/server/trace/trace-service.ts` | 开发调试/OTLP 导出 | @opentelemetry/api |
| Trace Export | `src/server/trace/trace-export.ts` | OTLP collector | @opentelemetry/sdk-trace-base |
| Usage Summary | `src/app/api/usage/summary/route.ts` | 前端用量面板 | agentRuns.usage JSON |
| Orchestrator Exec | `src/server/agent-runner-execution.ts` | agent-runner.ts | DispatchPlan, TaskEvent |
| Cost Boundary | `src/server/v9/cost/cost-boundary-service.ts` | V9 管理面板 | FederatedExecution, Commercialization |
| CostMeter | `src/server/billing/cost-meter.ts` | V6 控制面板 (见 v6-control-plane.ts) | 内存存储 |
| TaskEventService | `src/server/task-event-service.ts` | agent-runner-execution.ts | dispatch_tasks, task_events 表 |

---

## 10. V10 新增建议

| 新增项 | 理由 | 参考来源 |
|--------|------|----------|
| V10 TraceRecord（DB 持久化） | 现有 TraceService 纯内存，无法回溯 | 参考 SpanRecord 树形结构 + task_events 表模式 |
| TraceEvent StreamEvent 类型 | 新增事件类型使 trace 可经 SSE 推送 | StreamEvent 联合类型扩展点 |
| cost-meter DB 持久化 | V4 CostMeter 是内存实现 | 参考 cost-meter.ts 接口设计 |
| /api/usage/summary cost 维度 | 现有只有 token，缺少 cost 聚合 | 参考 cost-meter.getAttribution |
| Trace 与 Run 关联查询 | 需要按 runId/conversationId 查 span 树 | 参考 task_events 按 runId 索引 |
