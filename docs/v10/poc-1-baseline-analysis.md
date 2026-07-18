# POC-1 基线分析 — 可复用现有代码组件清单

> **POC**: Agent Mesh — Peer-to-Peer Runtime Federation  
> **分析日期**: 2026-07-18  
> **基线版本**: V9 post-GA (`v9.0.0-post4`)

---

## 目录

1. [现有可复用组件清单](#1-现有可复用组件清单)
2. [组件接口摘要](#2-组件接口摘要)
3. [需要新增的部分](#3-需要新增的部分)
4. [复用 vs 新写决策表](#4-复用-vs-新写决策表)
5. [依赖关系图](#5-依赖关系图)
6. [风险与注意事项](#6-风险与注意事项)

---

## 1. 现有可复用组件清单

| # | 组件 | 文件路径 | 复用策略 | POC-1 用途 |
|---|------|---------|---------|-----------|
| 1 | **EventBus** | `src/server/event-bus.ts` | 直接复用 | 本地事件分发；跨实例需桥接 |
| 2 | **SSE Stream** | `src/app/api/stream/route.ts` | 直接复用 | 前端 SSE 订阅不变；添加远程源 |
| 3 | **Federation Service** | `src/server/v8/federation/federation-service.ts` | 核心复用 | Partner onboarding, trust review, evidence exchange, boundary enforcement |
| 4 | **AgentRunner** | `src/server/agent-runner.ts` | 接口不变，加路由中间件 | 本地 agent 执行接口不变；跨 mesh 路由嵌入中间件 |
| 5 | **Adapter 框架** | `src/server/adapters/` | 直接复用 | 屏蔽 agent 平台差异，保持统一 StreamEvent 流 |
| 6 | **AgentRunner Runtime** | `src/server/agent-runner-runtime.ts` | 直接复用 | buildAdapterInput / consumeStream — 保持不变 |
| 7 | **Dispatch Queue** | `src/server/dispatch-queue-service.ts` | 直接复用 | 本地调度队列；跨实例需新队列 |
| 8 | **StreamEvent 类型** | `src/shared/types.ts` (line 572-630) | 直接复用 | 统一事件类型系统 — 新增 mesh 事件变体 |

---

## 2. 组件接口摘要

### 2.1 EventBus (`src/server/event-bus.ts`)

```typescript
// 进程内事件总线 — 所有 Adapter 产生的 StreamEvent 经由此分发到 SSE 订阅者

class EventBus {
  publish(event: StreamEvent): void
  subscribe(listener: (event: StreamEvent) => void): () => void
  // 返回 unsubscribe 函数
}

// 单例（globalThis 跨 HMR 保活）
export const eventBus: EventBus
```

**关键设计点**:
- 使用 `EventEmitter` + `setMaxListeners(0)`
- 单进程、内存内、无持久化
- 所有事件类型共享同一 channel (`'event'`)

**POC-1 影响**: 需要「桥接」模式 — 本地 EventBus 订阅后通过 WebSocket/NATS 转发到远程实例，同时接收远程事件注入到本地 EventBus。

---

### 2.2 SSE Stream (`src/app/api/stream/route.ts`)

```typescript
// GET /api/stream — 全局 SSE 端点
export async function GET(req: NextRequest): Promise<Response>
```

**响应细节**:
- `Content-Type: text/event-stream; charset=utf-8`
- 15s 心跳 (`{type:'heartbeat', timestamp}`)
- 连接即发 `{type:'connected', timestamp}`
- 数据格式: `data: JSON\n\n`
- ABORT 处理: `req.signal.addEventListener('abort', close)`

**POC-1 影响**: 前端无需改动。mesh 场景需要 SSE 端点订阅**所有**已发现的 mesh 实例的事件。可选的方案：
1. **SSE 聚合器** — 后端统一收拢多实例事件，单条 SSE 流输出
2. **多 SSE 连接** — 前端各自连接每个实例（复杂度高，不推荐）

---

### 2.3 Federation Service (`src/server/v8/federation/federation-service.ts`)

**导出类型**:
```typescript
type FederationRole = 'viewer' | 'member' | 'admin' | 'owner'
type FederationPartnerStatus = 'DRAFT' | 'EVIDENCE_PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'ACTIVE' | 'SUSPENDED' | 'REVOKED' | 'REJECTED'
type FederationTrustLevel = 'T0' | 'T1' | 'T2' | 'T3'
type FederationEvidenceType = 'IDENTITY' | 'SECURITY_PROFILE' | 'DATA_HANDLING' | 'RUNTIME_CAPABILITY' | 'CONTACT' | 'INCIDENT_RESPONSE'
type FederationDecision = 'PASS' | 'FAIL' | 'WARN'
```

**核心操作**:
| 函数 | 用途 | POC-1 复用 |
|------|------|-----------|
| `listFederationPartners()` | 列举伙伴并提供统计 | ✅ 直接 — mesh 节点注册 |
| `createFederationPartner()` | 创建伙伴（DRAFT 状态） | ✅ 直接 — mesh 节点注册 |
| `updateFederationPartner()` | 更新伙伴信息 | ✅ 直接 |
| `submitFederationPartnerEvidence()` | 提交信任证据 | ✅ 直接 — mesh 节点认证材料 |
| `reviewFederationPartner()` | 执行 trust review | ✅ 直接 — evaluateTrustReview 引擎 |
| `configureFederationBoundary()` | 配置访问边界 | ✅ 直接 |
| `issueFederationCredential()` | 颁发凭证 | ✅ 直接 |
| `activateFederationPartner()` | 激活（→ ACTIVE, T3） | ✅ 直接 |
| `suspendFederationPartner()` | 暂停 | ✅ 直接 |
| `revokeFederationPartner()` | 吊销 | ✅ 直接 |
| `resumeFederationPartner()` | 恢复 | ✅ 直接 |
| `testFederationBoundary()` | 运行时边界检测 | ✅ 直接 — 每个跨实例请求前调用 |
| `buildPartnerEvidencePackage()` | 构建证据包 | ✅ 直接 — 跨实例证据交换 |
| `getFederationPartnerLineage()` | 获取血缘 | ✅ 直接 |
| `isFederationEnabled()` / ... | Feature flag 门控 | ✅ 直接 |

**内部引擎 (evaluateTrustReview)**:
- 检查 6 类必需证据 (IDENTITY, SECURITY_PROFILE, DATA_HANDLING, RUNTIME_CAPABILITY, CONTACT, INCIDENT_RESPONSE)
- 检查 Boundary (无通配符)
- 检查 Credential (未吊销/未过期)
- 输出 controlResults + decision (PASS/FAIL/WARN)

**POC-1 影响**: V9 federation 是 POC-1 最核心的复用资产。mesh 节点的**身份认证**、**信任评定**、**边界控制**、**证据交换**全部复用此服务。只需在**发现层**之上调用即可。

---

### 2.4 AgentRunner (`src/server/agent-runner.ts`)

```typescript
const AgentRunner = {
  run(args: RunArgs): { runId: string; promise: Promise<RunResult> }
  abort(runId: string): boolean
}
```

**RunArgs 接口** (`src/server/agent-runner-types.ts`):
```typescript
interface RunArgs {
  agentId: string
  conversationId: string
  triggerMessageId: string
  parentRunId?: string
  overridePrompt?: string
  overrideSystemPrompt?: string
  overrideToolNames?: string[]
  requireTaskReport?: boolean
  parentSignal?: AbortSignal
  dispatchTaskRowId?: string
  childTaskContext?: ChildTaskContext
}
```

**内部分支**:
- `executeSimpleRun()` — 非 Orchestrator Agent
  - 从 registry 获取 adapter: `agentRegistry.getAdapter(agent)`
  - 调用 `adapter.stream(input, signal)`
  - 消费事件流: `consumeStream(stream, agentId, runId, ...)`
- `executeOrchestratorRun()` — Orchestrator Agent
  - 三阶段: PLAN → EXECUTE → AGGREGATE
  - 使用 `AgentRunner.run` 产生子 run

**Adapter 路由机制** (`src/server/adapters/registry.ts`):
```typescript
class AgentRegistry {
  register(adapter: AgentPlatformAdapter): void
  getAdapter(agent: AgentRow): AgentPlatformAdapter
}

interface AgentPlatformAdapter {
  readonly name: AdapterName
  stream(input: AdapterInput, signal: AbortSignal): AsyncIterable<StreamEvent>
}
```

当前注册的 adapter:
| AdapterName | 文件 | 说明 |
|------------|------|------|
| `mock` | `mock-adapter.ts` | 测试用 |
| `custom` | `custom-agent-adapter.ts` | OpenAI 兼容协议 |
| `claude-code` | `claude-code-adapter.ts` | Claude Code SDK |
| `codex` | `codex-adapter.ts` | OpenAI Codex SDK |

**POC-1 影响**:
- `AgentRunner.run()` 接口**不变** — mesh 路由中间件拦截 `dispatchTaskRowId` 相关的子 run
- 当前 dispatch 队列 (`drainNativeDispatchQueue`) 只处理本地任务 — 需要扩展为「本地队列 + 远程队列」
- Adapter 系统完美支持新增 `mesh-adapter` 来封装远程实例调用

---

### 2.5 AgentRunner Runtime (`src/server/agent-runner-runtime.ts`)

```typescript
// 构造 AdapterInput
async function buildAdapterInput(
  args: RunArgs, agent: AgentRow, runId: string,
  prompt: string, workspace: WorkspaceRow,
  toolNames: string[], systemPromptOverride: string | undefined,
  attachments: AdapterAttachment[],
): Promise<AdapterInput>

// 消费事件流
async function consumeStream(
  stream: AsyncIterable<StreamEvent>,
  agentId: string, runId: string,
  onToolCall?, onTaskStatusReport?,
): Promise<RunExecutionResult>
```

**POC-1 影响**: 完全复用。buildAdapterInput 产生标准化输入，consumeStream 消费事件流并持久化 — 远程实例的返回同样以 StreamEvent 流形式交付。

---

## 3. 需要新增的部分

### 3.1 必须新增（POC-1 验证必要）

| # | 组件 | 说明 | 优先级 |
|---|------|------|--------|
| **M1** | **Mesh 发现服务** | 实例发现机制 — 起步用配置文件（静态 JSON），可选扩展到 mDNS/etcd | 🔴 P0 |
| **M2** | **跨实例任务路由** | AgentRunner 的 dispatch 中间件 — 识别目标 agent 所属实例，若为远程则通过 MeshClient 转发 | 🔴 P0 |
| **M3** | **Mesh 客户端** | 向远程实例发起 task 调用的 HTTP/SSE 客户端，包装为 AdapterInput → StreamEvent 流 | 🔴 P0 |
| **M4** | **Mesh 服务端端点** | 远程实例暴露的接收端点（POST /api/mesh/invoke）— 接收任务、执行、返回 StreamEvent 流 | 🔴 P0 |
| **M5** | **跨实例事件桥接** | EventBus ↔ 远程 SSE 的双向桥接 — 使本地订阅者能收到远程 run 的事件 | 🟡 P1 |

### 3.2 可选新增（POC-1 验证后）

| # | 组件 | 说明 | 优先级 |
|---|------|------|--------|
| **M6** | **证据签名/认证** | 跨实例证据包的数字签名或 attestation — 确保执行结果未被篡改 | 🟡 P1 |
| **M7** | **Mesh 拓扑/健康仪表板** | 展示 mesh 节点状态、延迟、活跃 run 数 | 🟢 P2 |
| **M8** | **自动重连/自愈** | 节点离线时等待恢复、超时后标记失效 | 🟢 P2 |
| **M9** | **SSE 聚合器** | 如果前端需要单条 SSE 流，新增聚合端点订阅多实例 | 🟢 P2 |

---

## 4. 复用 vs 新写决策表

| 功能 | V9 资产 | 决策 | 理由 |
|------|---------|------|------|
| 事件发布/订阅 | `EventBus` | ✅ **复用** | 接口完备，仅需桥接 |
| 前端 SSE 流 | `GET /api/stream` | ✅ **复用** | 前端零改动 |
| Partner 生命周期 | `FederationService` | ✅ **复用** | 完整的 DRAFT→ACTIVE→REVOKE 流程 |
| Trust review | `evaluateTrustReview()` | ✅ **复用** | 确定性规则引擎，可直接作用于 mesh 节点 |
| Boundary enforcement | `testFederationBoundary()` | ✅ **复用** | 运行时边界检测，每个跨实例请求前执行 |
| Agent 执行引擎 | `AgentRunner.run()` | ✅ **复用** | 接口不变；mesh 路由在调用前拦截 |
| Adapter 抽象 | `AgentPlatformAdapter` | ✅ **复用** | 可新增 `mesh-adapter` |
| Dispatch 队列 | `dispatch-queue-service` | ⚠️ **扩展** | 添加远程队列分支 |
| StreamEvent 类型 | `src/shared/types.ts` | ✅ **复用 + 扩展** | 添加 mesh-specifc 事件变体 |
| 实例发现 | — | 🆕 **新写** | 静态注册表起步 |
| 跨实例路由 | — | 🆕 **新写** | Route by agentId → remote target |
| 远程任务执行端点 | — | 🆕 **新写** | Accept + execute + stream back |
| 远程事件桥接 | — | 🆕 **新写** | WebSocket/NATS 桥接 |
| 证据签名 | — | 🆕 **新写** | 跨实例完整性验证 |
| Mesh 健康检查 | — | 🆕 **新写** | Ping + latency 探测 |

---

## 5. 依赖关系图

```
┌──────────────────────────────────────────────┐
│                新写层 (POC-1)                  │
│                                                │
│  ┌──────────┐  ┌─────────────┐  ┌──────────┐ │
│  │ M1: 发现  │→ │ M2: 路由中间件│→ │ M4: 远程  │ │
│  │ (静态注册)│  │ (AgentRunner)│  │ 执行端点 │ │
│  └──────────┘  └──────┬──────┘  └─────┬────┘ │
│                       │               │       │
│  ┌──────────┐         │               │       │
│  │ M3: Mesh │←────────┘               │       │
│  │ Client   │←─────────────────────────┘       │
│  └────┬─────┘                                   │
│       │ M5: 事件桥接                            │
│       └──────────────┐                         │
├──────────────────────┼─────────────────────────┤
│                 复用层 (V9)                      │
│                      │                          │
│  ┌──────────┐  ┌─────┴──────┐  ┌──────────┐   │
│  │ EventBus │←→│ SSE Stream │  │  EventBus │   │
│  │ (本地)   │  │ (本地前端) │  │ (远程)    │   │
│  └──────────┘  └────────────┘  └──────────┘   │
│       ↑                                         │
│  ┌────┴─────────┐  ┌────────────────────┐       │
│  │ AgentRunner   │  │ FederationService  │       │
│  │ + Adapter     │  │ (trust + evidence) │       │
│  │ + Runtime     │  │ + Boundary         │       │
│  └──────────────┘  └────────────────────┘       │
└──────────────────────────────────────────────────┘
```

---

## 6. 风险与注意事项

### 6.1 已知风险

| # | 风险 | 级别 | 缓解措施 |
|---|------|------|---------|
| R1 | SSE 是单向连接（服务器→客户端），mesh 需要双向通信 | 🟠 **中** | 远程实例用 SSE 返回事件，但发起方需 HTTP POST 请求。双向 SSE 需额外 WebSocket |
| R2 | EventBus 是单进程内存事件总线 — 无法直接跨进程 | 🔴 **高** | 必须桥接。方案：本地 EventBus.subscribe → 序列化 → 远程 WebSocket/NATS push |
| R3 | 当前 dispatch 队列（dispatch-queue-service）设计为单实例单进程 | 🟠 **中** | 扩展 dispatch 逻辑：检查目标 Agent 所在实例，本地则走现有队列，远程则走 MeshClient |
| R4 | FederatonService 使用本地 DB — Remote 实例无法直接访问 | 🟠 **中** | 每个 mesh 节点独立维护自己的 federation 数据；通过证据包交换信任信息 |
| R5 | 跨实例延迟可能超 2× | 🔴 **高** | POC-1 必须测量延迟，超过 5× 即为失败条件 |

### 6.2 设计约束

1. **V9 完全向后兼容** — 任何新增代码不得破坏单实例模式
2. **StreamEvent 类型扩展** — 新增 mesh 事件时使用 `|` 联合扩展，不修改现有变体
3. **E2E 测试不得回归** — 现有 V9 e2e 测试套件必须在 mesh 修改后仍然通过
4. **无新数据库引擎** — SQLite/PostgreSQL 继续使用

### 6.3 推荐实施顺序

```
Phase 1 ── 静态注册 + 远程端点 + MeshClient
  M1 (最小: 静态 JSON 配置) → M4 (远程端点) → M3 (MeshClient)

Phase 2 ── 路由集成 + 事件桥接
  M2 (AgentRunner 路由中间件) → M5 (事件桥接)

Phase 3 ── 信任 + 边界集成
  复用 FederationService 对接 mesh 节点认证 → 证据交换

Phase 4 ── 测量 + 优化
  延迟测量 → 超时/重试 → (可选) 证据签名
```

---

## 附录：关键源码路径

| 文件 | 行数 | 关键内容 |
|------|------|---------|
| `src/server/event-bus.ts` | 40 | EventBus 类 |
| `src/app/api/stream/route.ts` | 65 | SSE 端点 |
| `src/server/v8/federation/federation-service.ts` | 1426 | 完整 federation 服务 |
| `src/server/agent-runner.ts` | 736 | AgentRunner + dispatch |
| `src/server/agent-runner-types.ts` | 85 | RunArgs / RunResult 类型 |
| `src/server/agent-runner-runtime.ts` | 323 | buildAdapterInput / consumeStream |
| `src/server/adapters/registry.ts` | 44 | Adapter 注册表 |
| `src/server/adapters/types.ts` | 81 | AgentPlatformAdapter 接口 |
| `src/shared/types.ts` | 690 | StreamEvent / 全部共享类型 |
