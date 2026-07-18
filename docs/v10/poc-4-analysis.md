# POC-4 基线分析 — 现有工具/适配器/Agent 注册机制盘点

> **POC**: Agent SDK — Type-Safe Tool Definition + Local Test Harness  
> **分析日期**: 2026-07-18  
> **基线版本**: V9 post-GA (`v9.0.0-post4`)

---

## 目录

1. [现有工具注册机制分析](#1-现有工具注册机制分析)
2. [Adapter 工具调用接口分析](#2-adapter-工具调用接口分析)
3. [StreamEvent 类型分析](#3-streamevent-类型分析)
4. [Agent 注册流程分析](#4-agent-注册流程分析)
5. [代码量统计与对比](#5-代码量统计与对比)
6. [关键痛点总结](#6-关键痛点总结)
7. [可复用组件清单](#7-可复用组件清单)

---

## 1. 现有工具注册机制分析

### 1.1 ToolDef 类型定义

文件: `src/server/tools/types.ts`

```typescript
export interface ToolDef {
  name: string
  description: string
  /** JSON Schema —— 同时用于 LLM API 的 tool 声明和我们自己的运行时校验 */
  parameters: Record<string, unknown>
  handler: (args: unknown, ctx: ToolContext) => Promise<ToolResult>
}

export interface ToolContext {
  conversationId: string
  workspacePath: string
  agentId: string
  runId: string
  abortSignal: AbortSignal
}

export type ToolResult =
  | { ok: true; value: unknown }
  | { ok: false; error: string }
```

**核心问题**: `parameters` 是 `Record<string, unknown>`，完全无类型约束。`handler` 的 `args` 也是 `unknown`，需要工具内部用 zod 做运行时校验。

### 1.2 工具注册模式

文件: `src/server/tools/registry.ts`

```typescript
class ToolRegistry {
  private tools = new Map<string, ToolDef>()

  register(tool: ToolDef): void { /* 去重注册 */ }
  get(name: string): ToolDef | undefined
  resolve(names: string[]): ToolDef[]
  async execute(toolName, args, ctx): Promise<ToolResult>
    // → 委托给 tool-gateway.ts 的 executeToolInvocation
}

// 手动注册每个工具
function buildRegistry(): ToolRegistry {
  const reg = new ToolRegistry()
  reg.register(writeArtifactTool)
  reg.register(readArtifactTool)
  reg.register(deployArtifactTool)
  reg.register(deployWorkspaceTool)
  reg.register(readAttachmentTool)
  reg.register(planTasksTool)
  reg.register(reportTaskStatusTool)
  reg.register(reportTaskResultTool)
  reg.register(fsListTool)
  reg.register(fsReadTool)
  reg.register(fsWriteTool)
  reg.register(bashTool)
  reg.register(askUserTool)
  reg.register(etfLabTool)
  reg.register(webFetchTool)
  reg.register(fdsSimTool)
  return reg
}
```

**总注册**: 16 个工具，所有引入和注册全部手动进行。

### 1.3 典型工具定义模式

每个工具都遵循相同模式（以 `bash.ts` 为例，399 行，工具定义约 35 行）：

```typescript
// 1. Zod schema（运行时校验）
const ArgsSchema = z.object({ command: z.string().min(1), cwd: z.string().min(1).optional(), ... })

// 2. ToolDef 对象
export const bashTool: ToolDef = {
  name: 'bash',
  description: '...',
  parameters: {        // ← 重复 Zod schema 为 raw JSON Schema
    type: 'object',
    required: ['command'],
    properties: { command: { type: 'string', description: '...' }, ... },
  },
  async handler(args, ctx) {  // ← args 是 unknown
    const parsed = ArgsSchema.safeParse(args)
    if (!parsed.success) return { ok: false, error: `Invalid args: ${parsed.error.message}` }
    return executeBashCommand(parsed.data, ctx)
  },
}
```

### 1.4 所有工具代码量统计

| 工具 | 文件名 | 总行数 | 工具定义部分 | 业务逻辑 | Zod Schema 行数 |
|------|--------|--------|-------------|----------|----------------|
| bash | `bash.ts` | 399 | ~35 | ~360 | 4 |
| web_fetch | `web-fetch.ts` | 250 | ~15 | ~235 | 3 |
| fs_write | `fs-write.ts` | 138 | ~17 | ~121 | 2 |
| fds_sim | `fds-sim.ts` | 515 | ~33 | ~482 | 3 |
| write_artifact | `write-artifact.ts` | 152 | ~32 | ~120 | 3 |
| ask_user | `ask-user.ts` | — | — | — | — |
| fs_list | `fs-list.ts` | — | — | — | — |
| fs_read | `fs-read.ts` | — | — | — | — |
| plan_tasks | `plan-tasks.ts` | — | — | — | — |
| (其他 7 个) | — | — | — | — | — |

**平均工具定义模版代码**: ~30-50 行/工具，其中至少 20 行是参数 JSON Schema 的重复声明。

---

## 2. Adapter 工具调用接口分析

### 2.1 AgentPlatformAdapter 接口

文件: `src/server/adapters/types.ts`

```typescript
interface AgentPlatformAdapter {
  readonly name: AdapterName
  stream(input: AdapterInput, signal: AbortSignal): AsyncIterable<StreamEvent>
}
```

### 2.2 Adapter 工具调用方式对比

| Adapter | 工具调用方式 | 工具集来源 | 是否需要 tool loop |
|---------|-------------|-----------|-------------------|
| `custom` | 手动 tool loop (max 8 turns)，通过 `toolRegistry.execute()` 执行 | `toolRegistry.resolve(input.toolNames)` | ✅ 需要 |
| `claude-code` | SDK 内置 tool loop，通过 `canUseTool` 回调桥接审批 | SDK 内置 + AgentHub 工具注册为 MCP server | ❌ SDK 内置 |
| `codex` | SDK 内置 tool loop，通过 `sandboxMode` / `approvalPolicy` 控制 | SDK 内置 + Codex tool 注入 | ❌ SDK 内置 |

**关键发现**:
- `custom` adapter 自己维护完整的 tool loop（解析 tool_calls → 执行 → 回灌结果 → 下一轮）
- `claude-code` 和 `codex` adapter 仅需注册工具供 SDK 使用，SDK 管理 loop
- SDK adapter 的工具通过 `canUseTool` (Claude) 或 `sandboxMode` (Codex) 做策略控制

### 2.3 custom adapter 的工具注册流

文件: `src/server/adapters/custom-agent-adapter.ts`

```typescript
// 工具定义 → OpenAI API tool 格式
function toApiTool(t: ToolDef): OpenAI.Chat.Completions.ChatCompletionTool {
  return {
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,  // ← 直接取 ToolDef.parameters (raw JSON Schema)
    },
  }
}

// 注册到 API
const toolDefs = toolRegistry.resolve(input.toolNames)
const apiTools = [...toolDefs.map(toApiTool), ...(mcpTools ?? []).map(toApiTool)]

// 工具执行
const result = await toolRegistry.execute(tc.name, args, ctx)
```

**问题**: `toApiTool` 直接透传 `parameters` 的 `Record<string, unknown>`，零类型检查。

---

## 3. StreamEvent 类型分析

### 3.1 工具相关事件

文件: `src/shared/types.ts` (line 572-630)

工具调用事件：
```typescript
| { type: 'tool.call'; messageId: string; callId: string; toolName: string; args: unknown }
| { type: 'tool.result'; messageId: string; callId: string; result: unknown; isError: boolean }
```

审批相关事件：
```typescript
| { type: 'fs_write.pending'; pendingWrite: PendingWrite }
| { type: 'fs_write.resolved'; pendingId: string; applied: boolean }
| { type: 'bash_command.pending'; pendingCommand: PendingBashCommand }
| { type: 'bash_command.resolved'; pendingId: string; approved: boolean }
| { type: 'mcp_tool_approval.pending'; pendingApproval: PendingMcpToolApproval }
| { type: 'mcp_tool_approval.resolved'; pendingId: string; approved: boolean }
| { type: 'ask_user.pending'; pendingQuestion: PendingQuestion }
| { type: 'ask_user.resolved'; pendingId: string; answered: boolean }
```

MessagePart 工具类型：
```typescript
| { type: 'tool_use'; callId: string; toolName: string; args: unknown }
| { type: 'tool_result'; callId: string; result: unknown; isError: boolean }
```

**发现**: 工具调用事件中的 `args` 和 `result` 全部是 `unknown`，需要在多个层级反复做类型断言。

### 3.2 事件生命周期

```
tool.call ──→ toolRegistry.execute() ──→ tool-gateway (approval) ──→ handler ──→ tool.result
```

SDK adapter (`claude-code` / `codex`) 走不同路径：
```
SDK 内置 tool loop ──→ canUseTool 桥接 ──→ AgentHub 审批 ──→ 结果回灌
```

---

## 4. Agent 注册流程分析

### 4.1 createCustomAgent

文件: `src/server/agent-service.ts`

```typescript
interface CreateAgentArgs {
  name: string
  avatar?: string
  description: string
  capabilities: string[]
  systemPrompt: string
  adapterName?: 'custom' | 'claude-code' | 'codex'
  modelProvider?: ModelProvider
  modelId?: string
  toolNames: string[]
  workspacePathAllowlist?: string[]
  supportsVision?: boolean
  apiKey?: string | null
  apiBaseUrl?: string | null
  mcpServerIds?: string[]
  isOrchestrator?: boolean
}
```

**当前流程**:
1. 客户端拼好所有字段 → 调用 API → `createCustomAgent()` 校验并写 DB
2. SDK adapter 的 `toolNames` 强制空数组（走 SDK 内置工具）
3. custom adapter 需要完整配置 `modelProvider` + `modelId` + `toolNames`

### 4.2 agent-service 注册流程

```
API route → createCustomAgent(args) → validateOpenAICompatibleBaseUrl/Key
  → db.insert(schema.agents, row)
  → return row
```

**无 SDK 层**: Agent 定义直接通过 DB 交互，没有中间的 SDK 抽象层辅助构建完整的 Agent 定义。

### 4.3 AgentRunner 中的 adapter 路由

文件: `src/server/agent-runner.ts`

```typescript
// 从 registry 获取 adapter
const adapter = agentRegistry.getAdapter(agent)

// 构造 input
const input = await buildAdapterInput(args, agent, runId, prompt, workspace, toolNames, ...)

// 执行流
const stream = adapter.stream(input, signal)
const result = await consumeStream(stream, agentId, runId, ...)
```

AgentRunner 对 adapter 无感知 — 仅需 `AgentPlatformAdapter` 接口。

---

## 5. 代码量统计与对比

### 5.1 当前工具定义代码量

| 指标 | 值 |
|------|-----|
| 工具总数 | 16 |
| 注册代码行数 | 17 行（buildRegistry 中逐行 register） |
| 工具类型定义（ToolDef, ToolContext, ToolResult） | ~25 行 |
| 平均工具定义模版代码 | ~30 行/工具 |

### 5.2 与 POC 成功标准的对比

| 成功标准 | 当前状态 | SDK 目标 |
|---------|---------|---------|
| Agent 定义代码量 | 200+ 行（直接 JSON Schema） | < 50 行 |
| 工具 Schema 编译期校验 | ❌ 无 | ✅ TypeScript generics |
| 本地测试 harness | ❌ 需要全栈启动 | ✅ mock conversation |
| 测试输出 per-tool log | ❌ 无 | ✅ 工具调用日志 |
| SDK 与现有 API 兼容 | — | ✅ 走现有 V9 API |

---

## 6. 关键痛点总结

### P1: 工具定义「双声明」问题 🚨

每个工具需要**手动维护两份参数 Schema**：
1. `parameters: Record<string, unknown>` — raw JSON Schema 用于 LLM API
2. Zod schema — 运行时参数校验

两份 Schema 可能不一致，且修改时容易遗漏。

**影响范围**: 16 个工具，每个工具定义多出 15-25 行重复代码。

### P2: 无编译期类型安全 🚨

- `args` 是 `unknown` — handler 内部必须手动 parse/safeParse
- `result` 是 `unknown` — 调用方必须手动类型断言
- `parameters` 是 `Record<string, unknown>` — LLM API 工具声明与 handler 参数类型无关联

### P3: 手动导入/注册 🟡

- 新工具需要手动 import + `reg.register(...)` 
- 注册顺序无关但容易遗漏
- 删除工具需要移除两处

### P4: 无本地测试能力 🚨

- 所有 adapter 依赖完整后端（DB、SSE、审批流程）
- `mock-adapter.ts` 存在但仅用于 E2E 测试
- 开发工具时无法单独测试 handler 的 tool loop 交互

### P5: Adapter 工具桥接零散 🟡

- `custom` adapter 手动维护 tool loop（8 轮上限）
- SDK adapter (`claude-code`, `codex`) 通过 `canUseTool` / `sandboxMode` 做桥接
- 每个 adapter 的工具控制策略各自实现

---

## 7. 可复用组件清单

| # | 组件 | 文件路径 | 复用策略 | SDK 用途 |
|---|------|---------|---------|---------|
| 1 | **ToolDef 类型** | `src/server/tools/types.ts` | 扩展（加泛型参数） | SDK 内部用泛型版，最终转为 ToolDef |
| 2 | **ToolRegistry** | `src/server/tools/registry.ts` | 直接复用 | SDK 生成的 ToolDef 注册到此 |
| 3 | **AgentPlatformAdapter** | `src/server/adapters/types.ts` | 接口不变 | SDK adapter 实现此接口 |
| 4 | **AdapterInput** | `src/server/adapters/types.ts` | 直接复用 | 测试 harness 构造此 input |
| 5 | **StreamEvent 类型** | `src/shared/types.ts` | 直接复用 + 扩展 | 测试 harness 输出事件流 |
| 6 | **AgentService** | `src/server/agent-service.ts` | 直接复用 | SDK 调用 create/update API |
| 7 | **MockAdapter** | `src/server/adapters/mock-adapter.ts` | 参考模式 | 测试 harness 模板 |
| 8 | **AgentRegistry** | `src/server/adapters/registry.ts` | 直接复用 | SDK adapter 注册 |
| 9 | **AgentRunner** | `src/server/agent-runner.ts` | 接口不变 | SDK agent 由此执行 |
| 10 | **zod** | 依赖 | 直接复用 | SDK 从 Zod schema 推导类型和 JSON Schema |

---

## 附录：关键源码路径

| 文件 | 行数 | 关键内容 |
|------|------|---------|
| `src/server/tools/types.ts` | 25 | ToolDef, ToolContext, ToolResult 类型 |
| `src/server/tools/registry.ts` | 83 | ToolRegistry 类 + 16 个工具注册 |
| `src/server/tools/bash.ts` | 399 | 典型工具定义模式 |
| `src/server/tools/web-fetch.ts` | 250 | 有 SSRF 保护的 web fetch 工具 |
| `src/server/tools/write-artifact.ts` | 152 | artifact 写入工具 |
| `src/server/tools/fds-sim.ts` | 515 | 最大工具（FDS 模拟） |
| `src/server/adapters/types.ts` | 81 | AgentPlatformAdapter + AdapterInput |
| `src/server/adapters/registry.ts` | 44 | AgentRegistry + 4 个 adapter |
| `src/server/adapters/adapter-utils.ts` | 61 | 事件构造 / 环境配置工具 |
| `src/server/adapters/custom-agent-adapter.ts` | 923 | 完整 tool loop (8 turns) |
| `src/server/adapters/claude-code-adapter.ts` | 1074 | Claude SDK 桥接 |
| `src/server/adapters/codex-adapter.ts` | 697 | Codex SDK 桥接 |
| `src/server/agent-service.ts` | 218 | Agent 创建/更新/删除 API |
| `src/server/agent-runner.ts` | 773 | AgentRunner + 路由 |
| `src/shared/types.ts` | 690 | StreamEvent + 全部共享类型 |
