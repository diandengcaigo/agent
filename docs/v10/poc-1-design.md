# POC-1 技术方案：Agent Mesh P2P Runtime

> **版本:** v0.1 (POC 设计阶段)
> **关联:** [V10 Pre-RFC](./v10-pre-rfc.md) Direction A · [POC Backlog](./v10-poc-backlog.md) POC-1
> **基线:** V9 GA tag `v9.0.0` · Federation Runtime (shipped)
> **状态:** DRAFT

---

## 目录

1. [设计目标与范围](#1-设计目标与范围)
2. [关键设计决策](#2-关键设计决策)
3. [架构总览](#3-架构总览)
4. [组件交互流程](#4-组件交互流程)
5. [API 设计草案](#5-api-设计草案)
6. [数据流详解](#6-数据流详解)
7. [信任模型](#7-信任模型)
8. [风险识别](#8-风险识别)
9. [工作量估算](#9-工作量估算)
10. [验收标准映射](#10-验收标准映射)

---

## 1. 设计目标与范围

### 1.1 目标

验证**两个独立 AgentHub 实例**（不同主机、独立 V9 部署）能在 V9 联邦信任边界内：
- 互相发现（mDNS 或配置注册表）
- 跨实例路由任务
- 交换执行证据（verifiable）
- 返回结果

### 1.2 范围

| 包含 | 不包含 |
|------|--------|
| 实例发现（mDNS + config fallback） | 多跳路由（A→B→C 的中继链） |
| 单次跨实例任务委托 | 网格拓扑自动愈合 |
| 基于 V9 联邦身份/凭证的信任建立 | 新 CA/PKI 体系 |
| Streaming 结果返回（SSE over WebSocket） | 全双工双向流（如实时协同编辑） |
| P2P 证据交换（signature-based） | 区块链式证据链 |
| V9 兼容性（单实例操作不变） | V9 回移植 |

### 1.3 成功标准

| # | 标准 | 目标值 |
|---|------|--------|
| S1 | 实例 A 发现实例 B | mDNS < 1s; config < 0.5s |
| S2 | A 委托简单任务给 B（如"读文件 X 并总结"） | 可执行 |
| S3 | B 在自身沙箱执行，返回 artifact + evidence | 可验证 |
| S4 | A 收到 evidence 并可验证签名 | 不可抵赖 |
| S5 | 端到端延迟 < 2× 本地执行 | ≤ 2× baseline |
| S6 | V9 单实例全量测试通过 | 0 regression |

---

## 2. 关键设计决策

### D1 — 发现机制: mDNS + Config-based Registry 双模式

**决策: mDNS（主） + Config Registry（备）**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **mDNS** (RFC 6762) | 零配置、LAN 自动发现、WSL 兼容 | 跨网段/NAT 不可达 | **主路径** — POC 用 multicast-dns npm 包 |
| **Config Registry** | 确定性强、可跨网络 | 需手动配置、运维负担 | **备路径** — JSON/YAML 文件 + 热重载 |
| 外部服务发现 (Consul/etcd) | 功能强 | 新增依赖、不支持本地优先 | ❌ 超过 POC 范围 |

**实现要点:**
- `MeshDiscoveryService` 封装两种策略，实现 `DiscoveryProvider` 接口
- mDNS 广播服务类型 `_agenthub-mesh._tcp`，携带 instanceId、version、capability hash
- Config Registry 监听 `config/mesh-nodes.yaml` 变化，支持 file watcher 热加载
- 两种策略的交集作为可用节点列表，优先 mDNS 发现的节点

### D2 — 跨实例通信: WebSocket (主) + HTTP SSE Fallback

**决策: WebSocket 为主通道，HTTP SSE 作为 fallback**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **WebSocket** | 全双工、低延迟、连接状态明确 | 需要 WSS、NAT 穿透 | **主路径** — ws npm + uWebSockets.js |
| HTTP SSE | 单工简单、HTTP 兼容 | 无法从 client→server 推送 | **Fallback** — 仅单向场景 |
| HTTP Long Poll | 兼容性最好 | 延迟高、资源浪费 | ❌ 不适合实时流式返回 |
| gRPC | 强类型、性能好 | 新增 protobuf 依赖、VS/Node 体验不佳 | ❌ 超出 POC 复杂度 |

**实现要点:**
- 使用 `ws`（轻量，单进程 POC 足够），未来可升级 uWebSockets.js
- 每个 mesh 连接由一个 `MeshChannel` 实例管理，封装 send/receive/close/error
- 消息格式: JSON 帧，带 `{ type, seq, instanceId, payload }` 头
- 安全管理: 连接建立前必须先完成信任握手（见[信任模型](#7-信任模型)）
- 支持自动重连（指数退避，POC 3 次上限）
- Server-Sent Events (SSE) fallback: 当 WebSocket 连接失败时，实例 A 通过 HTTP POST 发起任务，实例 B 通过 SSE 流式返回结果

### D3 — 路由层: Middleware 模式

**决策: Middleware Pipeline 包装在 AgentRunner 调用链中**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **Middleware** | 对上层/下层透明、可组合、切面分离 | 增加调用链深度 | **选型** — 类似 Koa/Express 中间件模式 |
| Adapter Wrapper | 复用 Adapter 接口 | 只能包装 adapter 层，无法干预发现/路由 | ❌ 粒度不够 |
| Router 独立进程 | 隔离性好 | 部署复杂、引入 IPC | ❌ 超出 POC |

**Middleware 链设计:**

```
AgentRunner.call()
  → meshDiscoveryMw(ctx, next)   // 检查目标实例是否可用
  → meshRoutingMw(ctx, next)     // 判断是否本地/远程，选 channel
  → meshAuthMw(ctx, next)        // 验证凭证，建立信任上下文
  → meshTransportMw(ctx, next)   // 序列化/反序列化，收/发
  → adapter.call() 或 remoteStream()  // 实际执行
```

**POC 实现:**
- 每个 middleware 是一个 async 函数 `(ctx: MeshContext, next: () => Promise<void>) => Promise<void>`
- `MeshRouter` 持有 middleware 数组，按注册顺序串联
- `MeshContext` 携带: `sourceInstance`, `targetInstance`, `task`, `credential`, `evidence/callback`
- 新增配置项 `mesh.inProcessOnly: boolean` — 默认 true（V9 兼容），设为 false 启用 mesh 路由
- 当目标 agent 在本地实例上时，中间件链短路直接调用本地 adapter

### D4 — 信任建立: 复用 V9 联邦身份体系

**决策: 复用 V9 Federation Credential + Evidence 体系，不新增 mesh CA**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **复用 V9 联邦** | 零信任基础设施投入、已审计 | V9 信任模型是 org-level 的 | **选型** — 加 instance-level token 扩展 |
| 新增 Mesh CA | 网格原生、粒度细 | 新 CA = 新 PKI、新轮换、新审计 | ❌ 复杂度不可接受 |

**实现要点:**
- POC 阶段: 扩展 V9 federation credential，添加 `instance` 范围和 `mesh_route` 标示
- 实例间信任握手流程:
  1. 实例 A 从自身 V9 credential 服务签发一个短期（5 min TTL）mesh 凭证
  2. A 通过 WebSocket 向 B 发送凭证（`mesh.connect` 消息）
  3. B 调用 V9 `verifyFederationCredential()` 验证凭证签名 + scope
  4. B 返回连接确认 + 自身凭证
  5. 连接建立，进入任务通信阶段
- 凭证内容: `{ issuer, instanceId, scope: { org, capabilities }, expiresAt, signature }`
- 每个任务在 MeshChannel 上复用同一个会话凭证，无需逐个任务重新握手

---

## 3. 架构总览

### 3.1 两层叠加架构

POC-1 不在 V9 8 层架构中新增独立层，而是作为**水平叠加层**接入 L3（Service Layer）和 L2（Adapter Layer）之间：

```
┌──────────────────────────────────────────────────────────────┐
│                     AgentHub Instance A                       │
│  ┌──────────────────────────────────────────────────────────┐ │
│  │  L3  Service Layer                                        │ │
│  │    AgentRunner → dispatchPlan → Orchestrator              │ │
│  │                ↓                                          │ │
│  │    ┌──── Mesh Router (middleware pipeline) ────┐          │ │
│  │    │  discovery → routing → auth → transport   │          │ │
│  │    └───────────────┬───────────────────────────┘          │ │
│  │                    │                                       │ │
│  │           ┌───────┴────────┐                               │ │
│  │           ▼                ▼                                │ │
│  │    L2 Adapter        MeshChannel(ws) ──→ Instance B        │ │
│  │    (local exec)        (remote exec)                        │ │
│  └──────────────────────────────────────────────────────────┘ │
│                        │                                       │
│              ┌─────────┴──────────┐                            │
│              ▼                    ▼                             │
│       mDNS Listener        WebSocket Server(:47100)            │
└──────────────────────────────────────────────────────────────┘
```

### 3.2 节点角色

POC-1 不区分 permanent/edge node。所有实例是对等的：

| 角色 | 说明 | POC 范围 |
|------|------|----------|
| Requester | 发起跨实例任务的实例 | Instance A |
| Executor | 接收并执行跨实例任务的实例 | Instance B |
| Relay | 转发任务到第三方的实例（中继） | ❌ V10 后续 |

### 3.3 启动时序（实例启动 + Mesh 连接）

```
Instance A                        Instance B
    │                                │
    ├─ MeshService.start()           ├─ MeshService.start()
    │  ├─ init WebSocket server      │  ├─ init WebSocket server
    │  ├─ mDNS advertise             │  ├─ mDNS advertise
    │  └─ mDNS browse                │  └─ mDNS browse
    │                                │
    ├──── A 发现 B ────────────────→ │
    │  (mDNS resolve → ws://B:47100) │
    │                                │
    ├──────────────── 信任握手 ──────→│
    │  mesh.connect { credential }   │  verify credential via V9
    │←────── mesh.accepted ──────────│
    │                                │
    ├── 连接状态: CONNECTED ────────→│
    │  (共享拓扑更新通知其他连接中的  │
    │   实例,但 POC 不实现扩散)       │
    │                                │
```

---

## 4. 组件交互流程

### 4.1 核心组件

| 组件 | 路径/模块 | 职责 |
|------|-----------|------|
| `MeshService` | `src/server/mesh/mesh-service.ts` | Mesh 生命周期：启动/停止、mDNS、WS server |
| `MeshDiscoveryProvider` | `src/server/mesh/discovery/` | 抽象接口 + mDNS + ConfigProvider 实现 |
| `MeshRouter` | `src/server/mesh/mesh-router.ts` | Middleware pipeline：决定本地/远程路由 |
| `MeshChannel` | `src/server/mesh/mesh-channel.ts` | 连接封装：WebSocket or SSE，消息序列化 |
| `MeshAuthService` | `src/server/mesh/mesh-auth.ts` | 信任握手、凭证签发/验证 |
| `MeshTransport` | `src/server/mesh/mesh-transport.ts` | StreamEvent 序列化/反序列化跨 wire |
| `MeshStore` | `src/server/mesh/mesh-store.ts` | 进程内节点列表 + 连接池 |

### 4.2 任务委托时序（详细）

```
Instance A (Requester)                    Instance B (Executor)
    │                                           │
    │  User: "read file X and summarize"        │
    │       │                                   │
    │       ▼                                   │
    │  AgentRunner.startRun()                    │
    │       │                                   │
    │       ▼                                   │
    │  MeshRouter.matchTarget(task)              │
    │  发现 B 有匹配 capability                  │
    │       │                                   │
    │       ▼                                   │
    │  MeshAuthService.signTaskCredential()      │
    │  → short-lived task JWT (5min)             │
    │       │                                   │
    │       ▼                                   │
    │  MeshChannel.send({                        │
    │    type: "mesh.task.request",              │
    │    seq: 1,                                 │
    │    payload: {                              │
    │      taskId,                               │
    │      sourceInstance,                        │
    │      credential,                            │
    │      input: { tool: "fs_read", args },     │
    │      responseMode: "stream"|"poll"         │
    │    }                                       │
    │  })                                        │
    │                             ────────────────│
    │                                  │           │
    │                                  ▼           │
    │                         MeshAuthService      │
    │                         .verifyCredential()  │
    │                                  │           │
    │                                  ▼           │
    │                         AgentRunner          │
    │                         .startRunRemote()    │
    │                                  │           │
    │                                  ▼           │
    │                         adapter.stream()     │
    │                         (local exec on B)    │
    │                                  │           │
    │  ←────────────────── mesh.stream.event ─────│
    │  (StreamEvent over WS frame, one per event)  │
    │       │                                      │
    │       ▼                                      │
    │  EventBus.publish(event)                      │
    │  → SSE → frontend                            │
    │       │                                      │
    │  ←──────────────── mesh.task.result ──────── │
    │  (final result + signed evidence)            │
    │       │                                      │
    │       ▼                                      │
    │  evidenceService.record(evidence)             │
    │       │                                      │
    │       ▼                                      │
    │  frontend shows result                        │
```

### 4.3 消息序列（Wire Protocol）

```
Client (Requester)                    Server (Executor)
    │                                       │
    ├── WS Connect ────────────────────────→│
    │                                       │
    ├── mesh.connect { credential } ────────→│
    │←── mesh.accepted { connId } ─────────┤
    │                                       │
    ├── mesh.task.request { task payload } →│
    │                                       ├─ validate task
    │                                       ├─ execute via AgentRunner
    │                                       │
    │←── mesh.stream.event { type, data } ─┤ (多次, per StreamEvent)
    │←── mesh.stream.event { type, data } ─┤
    │←── mesh.stream.event { type, data } ─┤
    │                                       │
    │←── mesh.task.result { result } ──────┤
    │←── mesh.task.evidence { evidence } ──┤ (signed)
    │                                       │
    ├── mesh.disconnect ───────────────────→│
```

---

## 5. API 设计草案

### 5.1 Wire 协议消息类型

所有消息为 JSON 帧，统一结构：

```typescript
interface MeshMessage {
  type: MeshMessageType
  seq: number            // 单调递增，用于去重/排序
  instanceId: string     // 发送方实例 ID
  timestamp: number
  payload: Record<string, unknown>
}
```

| 类型 | Direction | 说明 |
|------|-----------|------|
| `mesh.connect` | C→S | 信任握手请求（携带 credential） |
| `mesh.accepted` | S→C | 连接接受（返回 connId） |
| `mesh.rejected` | S→C | 连接拒绝（返回 reason） |
| `mesh.task.request` | C→S | 任务委托请求 |
| `mesh.task.accepted` | S→C | 任务接受确认（返回 runId） |
| `mesh.task.rejected` | S→C | 任务拒绝（返回 reason） |
| `mesh.stream.event` | S→C | Streaming event (每个 StreamEvent 一条) |
| `mesh.task.result` | S→C | 最终结果 |
| `mesh.task.evidence` | S→C | 执行证据（签名的 evidence package） |
| `mesh.task.abort` | C→S | 中止任务 |
| `mesh.error` | 双向 | 协议级错误 |
| `mesh.ping` / `mesh.pong` | 双向 | 心跳保持 |
| `mesh.instance.info` | 双向 | 实例信息交换 |
| `mesh.disconnect` | 双向 | 优雅关闭 |

### 5.2 StreamEvent 跨 Wire 序列化

现有的 `StreamEvent` 是 TypeScript 联合类型（非 JSON-native），需定义可序列化的 wire format：

```typescript
interface WireStreamEvent {
  type: string              // StreamEvent type discriminant
  conversationId: string
  runId: string
  seq: number               // ordering per-run
  data: Record<string, unknown>  // event-specific payload
}

// 反序列化: WireStreamEvent → StreamEvent（在接收端重建类型）
// 序列化:   StreamEvent → WireStreamEvent（在发送端展平）
```

### 5.3 新增配置 (`config/mesh.yaml`)

```yaml
mesh:
  enabled: false                     # 默认关闭，V9 兼容
  inProcessOnly: true                # 默认只跑本地，V9 兼容

  instance:
    id: "auto"                       # "auto" = UUID 生成
    label: "dev-instance"
    listenPort: 47100                # WebSocket 端口

  discovery:
    providers:
      - type: mdns
        options:
          serviceName: "_agenthub-mesh._tcp"
          browseTimeoutMs: 5000
          advertise: true
      - type: config
        options:
          filePath: "config/mesh-nodes.yaml"
          watch: true

  trust:
    federationCredentialScope: "mesh_instance"
    credentialTTLSec: 300            # 5 min
    allowedOrgs: []                  # 空 = 所有已联邦信任的组织

  transport:
    heartbeatIntervalSec: 15
    reconnectMaxAttempts: 3
    reconnectBaseDelayMs: 1000
    messageTimeoutMs: 30000          # 等待 response 超时
```

### 5.4 内部暴露接口

```typescript
// MeshService — POC 主入口
class MeshService {
  async start(): Promise<void>
  async stop(): Promise<void>
  getStatus(): MeshStatus
  getPeers(): MeshPeerInfo[]
}

// MeshRouter — 路由决策
class MeshRouter {
  matchTarget(task: Task): { type: 'local' | 'remote'; target?: MeshPeerInfo }
  registerMiddleware(mw: MiddlewareFn): void
}

// MeshChannel — 连接封装
class MeshChannel {
  send(msg: MeshMessage): Promise<void>
  onMessage(handler: (msg: MeshMessage) => void): void
  streamTask(task: Task): AsyncIterable<MeshMessage>
  get state(): 'connecting' | 'connected' | 'disconnected' | 'error'
  close(): Promise<void>
}

// MeshAuthService — 信任
class MeshAuthService {
  issueMeshCredential(scope: { agentId: string; capabilities: string[] }): Promise<MeshCredential>
  verifyCredential(token: string): Promise<CredentialVerification>
  createTaskCredential(taskId: string, ttlSec?: number): Promise<string>
}

// MeshStore — 节点/连接管理
class MeshStore {
  registerPeer(info: MeshPeerInfo): void
  unregisterPeer(instanceId: string): void
  getPeer(instanceId: string): MeshPeerInfo | undefined
  listPeers(): MeshPeerInfo[]
  getChannel(instanceId: string): MeshChannel | undefined
}
```

---

## 6. 数据流详解

### 6.1 发现数据流

```
MeshDiscoveryService.start()
  ├→ mDNSProvider.start()
  │    ├→ mDNS.advertise({ name, port, txt: {version, capsHash} })
  │    ├→ mDNS.browse('_agenthub-mesh._tcp')
  │    │   └→ on('serviceUp') → parseTXT → registerPeer()
  │    └→ on('serviceDown') → unregisterPeer()
  │
  ├→ configFileProvider.start()
  │    ├→ load config/mesh-nodes.yaml → registerPeer()
  │    ├→ fs.watch → reload on change
  │    └→ registerPeer() for each configured node
  │
  └→ emit('peersChanged', MeshStore.listPeers())
```

### 6.2 任务执行数据流（详细字段）

```
Requester                                           Executor
────────                                              ────────
mesh.task.request {
  taskId: "task_abc123",
  sourceInstance: "inst-A-uuid",
  credential: "<JWT with scope + exp>",
  input: {
    agentId: "ag_xyz",          // 在 B 上执行的 agent ID
    prompt: "read file /data/report.md and summarize",
    attachments: [],
    toolNames: ["fs_read", "read_artifact"],
    workspacePathAllowlist: ["/data"],
    responseMode: "stream"      // 或 "poll" (非流式)
  }
}
                                    → verify credential
                                    → validate agent/tools
                                    → create run (agentRunnerRemote)
                                    → attach remoteStream adapter

mesh.stream.event {                ←  stream type: "text"
  seq: 1,
  data: { parts: [{type:"text", text:"I'll read the file..."}] }
}
mesh.stream.event {                ←  stream type: "tool_call"
  seq: 2,
  data: { toolName: "fs_read", args: {path: "/data/report.md"} }
}
mesh.stream.event {                ←  stream type: "tool_result"
  seq: 3,
  data: { toolName: "fs_read", result: "<file content>" }
}
mesh.task.result {
  seq: 4,
  data: {
    status: "complete",
    artifacts: [{
      id: "art_def456",
      type: "document",
      title: "Summary of report.md"
    }]
  }
}
mesh.task.evidence {
  seq: 5,
  data: {
    evidencePackage: {
      version: "1.0",
      executionId: "task_abc123",
      runId: "run_789",
      capabilityVersion: "1.2.0",
      inputHash: "sha256:aaaa...",
      artifactHash: "sha256:bbbb...",
      timestamp: 1712345678000,
      signature: "<ed25519-signature>",
      signingKeyId: "mesh-key-v1:inst-B-uuid"
    }
  }
}
```

### 6.3 错误/边界场景

| 场景 | 行为 |
|------|------|
| B 离线时 A 发送请求 | 连接失败 → 加入重试队列 → 超时后返回 `REMOTE_UNAVAILABLE` |
| B 拒绝凭证 | 返回 `mesh.rejected` + reason → A 记录审计事件 |
| B 执行超时 | B 发送 `mesh.task.result { status:"failed", reason:"timeout" }` |
| 中途网络断连 | A 自动重连（3 次上限）→ 恢复后 B 返回已缓存的结果 + evidence |
| 流中断连 | B 已执行的部分结果 → B 尝试返回已完成的 artifact；未完成的任务标记为 `interrupted` |
| 资源不足（盘空间/配额） | B 拒绝任务 → `mesh.task.rejected { reason: "resource_constrained" }` |

---

## 7. 信任模型

### 7.1 信任链

```
V9 Federation Trust Domain (org-level)
  └─ V9 Federation Credential (org + partner scope)
       └─ V10 Mesh Instance Credential (org + instance + capabilities)
            ├─ 实例间身份验证（握手阶段）
            └─ 每个任务的短期 Token（task-scoped）
```

### 7.2 凭证格式

```typescript
interface MeshCredential {
  version: 1
  type: 'mesh.instance' | 'mesh.task'
  
  // Issuer info
  issuerInstanceId: string
  issuerOrgId: string
  
  // Subject (which instance can use this credential)
  subjectInstanceId: string
  
  // Scope
  allowedCapabilities: string[]     // 允许委托的能力列表
  allowedTools: string[]            // 允许远程使用的工具
  maxTaskDurationSec: number        // 单任务最大时长
  
  // Validity
  issuedAt: number
  expiresAt: number                 // ≤ 300s for instance, ≤ 60s for task
  
  // Cryptographic binding
  nonce: string
  signature: string                 // Ed25519 signed by issuer's mesh key
  
  // Audit
  auditRef: string                  // 关联 V9 audit 记录 ID
}
```

### 7.3 密钥管理

POC 阶段使用 Ed25519 密钥对：
- 每实例在首次启动时生成一个 mesh 密钥对
- 公钥通过 V9 联邦凭证渠道交换（或首次握手时带外交换）
- 私钥存 `~/.agenthub/mesh/identity.key`（加密存储不在 POC 范围）
- 密钥轮换: POC 不做，V10 阶段引入

---

## 8. 风险识别

| # | 风险 | 等级 | 概率 | 影响 | 缓解措施 |
|---|------|------|------|------|----------|
| R1 | mDNS 在 Windows/WSL 2 上不可靠 | **高** | 中 | 发现失败 | Config Registry 作为强备；POC 在 Linux 首选验证 |
| R2 | WebSocket 连接跨 NAT/防火墙失败 | **高** | 中 | 连接失败 | SSE fallback；提示用户检查防火墙 47100 端口 |
| R3 | StreamEvent 跨 wire 序列化丢失类型信息 | 中 | 低 | 接收端解析错误 | WireStreamEvent 带 type discriminant + zod 校验 |
| R4 | 远程任务超时导致资源泄漏 | 中 | 中 | Executor 端 run 未清理 | MeshChannel 强制 30s 超时 + abort propagation |
| R5 | 恶意实例仿冒身份 | **高** | 低 | 数据泄露 | V9 联邦凭证验证 + 签名验证 + 短期 TTL |
| R6 | AgentRunner 状态可观测性降低 | 中 | 中 | 运维困难 | 新增 mesh 专用 logging context + 追踪 ID |
| R7 | V9 测试回归（单实例行为变更） | **高** | 低 | CI 失败 | 所有 mesh 代码通过 feature flag 默认关闭；单实例测试不走 middleware |
| R8 | 与现有 EventBus 单例冲突 | 中 | 低 | 事件混乱 | remote StreamEvent 经 MeshTransport 转换后注入本实例 EventBus |

---

## 9. 工作量估算

估算基于单人全职开发（常规 TypeScript + Node.js），不包括测试环境搭建和 CI 配置。

### WP1 — Mesh 基建 (2 天)

| 任务 | 工时 | 产出 |
|------|------|------|
| `MeshService` 骨架 + 生命周期 | 0.5 d | 启动/停止、状态管理 |
| `WebSocket` server + client 封装 | 0.5 d | MeshChannel（send/onMessage/streamTask） |
| `mDNS` 发现（multicast-dns） | 0.5 d | Advertise + Browse + Peer 注册 |
| `ConfigFileProvider` | 0.25 d | YAML 加载 + watch |
| `MeshStore` 节点/连接池 | 0.25 d | 进程内存储 |

### WP2 — 路由与中间件 (2 天)

| 任务 | 工时 | 产出 |
|------|------|------|
| `MeshRouter` + Middleware Pipeline | 0.5 d | route mixin + middleware 注册 |
| `MeshDiscoveryMw` | 0.25 d | 节点可用性检查 |
| `MeshRoutingMw` | 0.5 d | 本地/远程路由决策 |
| `MeshAuthMw` | 0.5 d | 信任握手 + 凭证验证 |
| `MeshTransportMw` | 0.25 d | StreamEvent ↔ WireStreamEvent 序列化 |

### WP3 — 信任与安全 (1.5 天)

| 任务 | 工时 | 产出 |
|------|------|------|
| `MeshAuthService.issueMeshCredential` | 0.5 d | 凭证签发 |
| `MeshAuthService.verifyCredential` | 0.25 d | 凭证验证 + V9 集成 |
| Ed25519 密钥生成 + 持久化 | 0.25 d | 身份密钥 |
| 任务级短期 token | 0.25 d | task-scoped credential |
| Evidence 签名 + 验证 | 0.25 d | signed evidence package |

### WP4 — 集成与测试 (2.5 天)

| 任务 | 工时 | 产出 |
|------|------|------|
| AgentRunner 集成 MeshRouter | 0.5 d | middleware 挂载到执行链 |
| feature flag（mesh.enabled） | 0.25 d | V9 兼容默认关 |
| remote AgentRunner（执行端） | 0.5 d | 接收远程请求 → 本地执行 |
| Error handling + 重试 | 0.5 d | 断连恢复、超时处理 |
| 单元测试（Vitest） | 0.5 d | 各组件单元覆盖 |
| E2E 测试（双实例 Playwright） | 0.25 d | 端到端验证 |

### 总计：8 天（1.6 周/0.8 人月）

> **注:** 不包括 V9 联邦身份体系的学习成本、CI 多实例测试编排、以及文档编写（已计入本设计文档）。若开发人员对 V9 Federation Codebase 不熟悉，建议加 1 天缓冲。

### 工作量分布

```
WP1 (Mesh 基建)     ████████████░░░░░░  25%  2d
WP2 (路由/中间件)    ████████████░░░░░░  25%  2d
WP3 (信任/安全)      █████████░░░░░░░░░  19%  1.5d
WP4 (集成/测试)      ██████████████░░░░  31%  2.5d
```

---

## 10. 验收标准映射

| 成功标准 | 验证方法 | 对应实现 |
|----------|----------|----------|
| S1: mDNS 发现 < 1s | 测试日志记录发现延迟 | `MeshDiscoveryService`: mDNS provider |
| S2: 任务委托可达 | 双实例任务委托 E2E 测试 | `MeshRouter` + `MeshChannel.streamTask()` |
| S3: B 在自身沙箱执行 | 验证 B 的工作目录、进程隔离 | `AgentRunner.startRunRemote()` + 本地 sandbox |
| S4: Evidence 可验证签名 | 接收端验证签名通过 | `MeshAuthService.verifyEvidence()` |
| S5: 延迟 < 2× 本地 | 比较远程/本地执行耗时 | E2E 测试计时 |
| S6: V9 零回归 | `pnpm test` + `pnpm e2e` 全量通过 | feature flag `mesh.enabled: false` |

---

## 附录 A: 新增/修改文件清单

```
src/server/mesh/
├── mesh-service.ts              # 主入口
├── mesh-router.ts               # Middleware pipeline
├── mesh-channel.ts              # WebSocket/SSE 连接封装
├── mesh-auth.ts                 # 信任/凭证服务
├── mesh-transport.ts            # 序列化
├── mesh-store.ts                # 节点/连接池
├── mesh-types.ts                # 所有类型定义
├── discovery/
│   ├── types.ts                 # DiscoveryProvider 接口
│   ├── mdns-provider.ts         # mDNS 实现
│   └── config-provider.ts       # Config File 实现
├── middleware/
│   ├── discovery-mw.ts          # 发现中间件
│   ├── routing-mw.ts            # 路由中间件
│   ├── auth-mw.ts               # 认证中间件
│   └── transport-mw.ts          # 传输中间件
├── __tests__/
│   ├── mesh-service.test.ts
│   ├── mesh-router.test.ts
│   ├── mesh-channel.test.ts
│   ├── mesh-auth.test.ts
│   ├── mesh-transport.test.ts
│   └── middleware.test.ts
└── index.ts                     # re-exports

config/mesh.yaml                 # 默认配置
config/mesh-nodes.yaml           # Config Registry 示例

e2e/
├── mesh-discovery.spec.ts       # 发现 E2E
├── mesh-task-delegation.spec.ts # 任务委托 E2E
├── mesh-evidence-verify.spec.ts # Evidence E2E
└── mesh-compatibility.spec.ts   # V9 单实例兼容 E2E
```

## 附录 B: 依赖清单

| 依赖 | 用途 | POC 版本 |
|------|------|----------|
| `ws` | WebSocket 服务端/客户端 | ^8.x |
| `multicast-dns` | mDNS 发现 | ^7.x |
| `@noble/ed25519` | Ed25519 签名/验证 | ^2.x |
| `js-yaml` | YAML 配置解析 | ^4.x |
| `chokidar` | 文件监视 | ^4.x (已有) |

> 所有新依赖均可在 pnpm workspace 中安装，无原生编译依赖。
