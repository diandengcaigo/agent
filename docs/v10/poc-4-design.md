# POC-4 Agent SDK 设计草案

> **POC**: Agent SDK — Type-Safe Tool Definition + Local Test Harness  
> **设计日期**: 2026-07-18  
> **设计版本**: v0.1 (POC draft)  
> **目标目录**: `packages/agenthub-sdk/` (独立包)

---

## 目录

1. [设计目标](#1-设计目标)
2. [SDK 架构总览](#2-sdk-架构总览)
3. [核心接口设计](#3-核心接口设计)
4. [工具定义（核心 API）](#4-工具定义核心-api)
5. [Agent 定义](#5-agent-定义)
6. [本地测试 Harness](#6-本地测试-harness)
7. [与现有系统的集成](#7-与现有系统的集成)
8. [工作量估算](#8-工作量估算)
9. [关键风险与缓解](#9-关键风险与缓解)
10. [验证计划](#10-验证计划)
11. [Dogfooding 计划](#11-dogfooding-计划)

---

## 1. 设计目标

### 1.1 核心指标

| 指标 | 当前 | 目标 |
|------|------|------|
| 新工具定义代码量 | ~30-50 行（含 JSON Schema 重复声明） | **< 15 行** |
| 新 Agent 定义代码量 | 200+ 行（手动拼字段） | **< 50 行** |
| 工具 Schema 类型安全 | ❌ 无（`Record<string, unknown>`） | ✅ 从 Zod Schema 推导 |
| 本地测试 | ❌ 需要全栈启动 | ✅ `describeTool()` 单文件可测 |
| 编译期错误捕获 | ❌ 运行时才能发现 Schema 不一致 | ✅ 类型不符 IDE 直接报错 |

### 1.2 非目标

- ❌ **不** 重写现有 adapter（`custom` / `claude-code` / `codex`）
- ❌ **不** 修改 ToolDef 运行时格式（向后兼容）
- ❌ **不** 引入新的数据库 schema
- ❌ **不** 替换 AgentRunner

---

## 2. SDK 架构总览

```
┌─────────────────────────────────────────────────────┐
│                   SDK 用户代码                        │
│                                                     │
│  import { defineTool, defineAgent } from            │
│    '@agenthub/sdk'                                  │
│                                                     │
│  const myTool = defineTool({ ... })                 │
│  const myAgent = defineAgent({ ... })               │
│                                                     │
│  // 测试                                            │
│  const harness = createTestHarness()                │
│  await harness.run(myAgent, { prompt: '...' })      │
└──────────────────┬──────────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────────┐
│            SDK 内部层 (@agenthub/sdk)                 │
│                                                     │
│  ┌────────────────┐  ┌─────────────────────────┐    │
│  │ defineTool()   │  │ defineAgent()           │    │
│  │ - Zod→JSON 编译 │  │ - 构建 CreateAgentArgs  │    │
│  │ - 类型推导      │  │ - Tool 连接              │    │
│  └────────┬───────┘  └──────────┬──────────────┘    │
│           │                     │                   │
│  ┌────────▼─────────────────────▼──────────────┐    │
│  │        运行时转换层                          │    │
│  │  SDKAgent → ToolDef[]                       │    │
│  │  SDKAgent → CreateAgentArgs                 │    │
│  └────────────────┬────────────────────────────┘    │
└───────────────────┬─────────────────────────────────┘
                    │
┌───────────────────▼─────────────────────────────────┐
│           现有 V9 系统                                │
│                                                     │
│  ToolRegistry  │  AgentService  │  AgentRunner      │
│  Adapter       │  EventBus      │  AgentRegistry   │
└─────────────────────────────────────────────────────┘
```

### 2.1 包结构

```
packages/agenthub-sdk/
├── package.json          # name: @agenthub/sdk
├── tsconfig.json
├── src/
│   ├── index.ts          # 公开 API 入口
│   ├── tool.ts           # defineTool() — 类型安全工具定义
│   ├── agent.ts          # defineAgent() — Agent 定义
│   ├── converter.ts      # SDK 类型 → ToolDef / CreateAgentArgs 转换
│   ├── test-harness.ts   # createTestHarness() — 本地测试
│   ├── types.ts          # SDK 内部类型定义
│   └── utils.ts          # Zod → JSON Schema 编译工具
├── tests/
│   ├── tool.test.ts
│   ├── agent.test.ts
│   └── test-harness.test.ts
└── examples/
    ├── simple-tool.ts
    └── simple-agent.ts
```

---

## 3. 核心接口设计

### 3.1 工具定义 — `defineTool()`

```typescript
import { z } from 'zod'
import { defineTool } from '@agenthub/sdk'

// 定义工具 Schema
const BashArgs = z.object({
  command: z.string().min(1),
  cwd: z.string().optional(),
  timeoutMs: z.number().int().positive().optional(),
})

// 推导出 args 类型
type BashArgsType = z.infer<typeof BashArgs>

// 类型安全的工具定义
const bashTool = defineTool({
  name: 'bash',
  description: 'Run a shell command inside the workspace.',
  schema: BashArgs,
  async handler(args: BashArgsType, ctx) {
    // args 的类型自动从 schema 推导
    // handler 返回值约束为 ToolResult
  },
})
```

**关键设计点**:
- `schema` 接受 Zod 对象，在编译期推导 `args` 类型
- `defineTool` 自动从 Zod Schema 生成 JSON Schema (`zod-to-json-schema`)
- handler 的 `args` 参数自动获得正确类型
- 返回类型约束为 `ToolResult`

### 3.2 defineTool 的类型定义

```typescript
// 内部类型（不暴露给用户）
interface SDKToolDef<T extends z.ZodObject<z.ZodRawShape>> {
  name: string
  description: string
  schema: T
  handler: (args: z.infer<T>, ctx: ToolContext) => Promise<ToolResult>
}

// 公开 API
function defineTool<T extends z.ZodObject<z.ZodRawShape>>(
  def: SDKToolDef<T>,
): SDKTool<T>
```

### 3.3 运行时转换

```typescript
// SDKTool → ToolDef（给 ToolRegistry 使用）
function toToolDef<T extends z.ZodObject<z.ZodRawShape>>(
  sdkTool: SDKTool<T>,
): ToolDef {
  return {
    name: sdkTool.name,
    description: sdkTool.description,
    parameters: zodToJsonSchema(sdkTool.schema),  // auto-compile
    async handler(args: unknown, ctx: ToolContext): Promise<ToolResult> {
      const parsed = sdkTool.schema.safeParse(args)
      if (!parsed.success) {
        return { ok: false, error: `Invalid args: ${parsed.error.message}` }
      }
      return sdkTool.handler(parsed.data as z.infer<T>, ctx)
    },
  }
}
```

### 3.4 批量注册

```typescript
function registerTools(registry: ToolRegistry, ...tools: SDKTool<any>[]): void {
  for (const tool of tools) {
    registry.register(toToolDef(tool))
  }
}

// 用法
registerTools(toolRegistry, bashTool, webFetchTool, fsWriteTool, ...)
```

---

## 4. 工具定义（核心 API）

### 4.1 简化后对比

**当前（300+ 行 bash.ts）**:
```typescript
const ArgsSchema = z.object({ command: z.string().min(1), ... })
export const bashTool: ToolDef = {
  name: 'bash',
  description: 'Run...',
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
  description: 'Run...',   // 可复用的长描述
  schema: bashArgs,
  handler(args, ctx) {     // args 自动类型安全
    return executeBashCommand(args, ctx)
  },
})

// 注册
registerTools(toolRegistry, bashTool, ...)
```

**代码量对比**:

| 维度 | 现有 | SDK | 减少 |
|------|------|-----|------|
| 工具定义模版 | ~30 行 | ~8 行 | ~73% |
| 参数 JSON Schema | 15-25 行 | 0 行（自动生成） | 100% |
| args 类型安全 | ❌ | ✅ | — |
| 双 Schema 一致性风险 | ⚠️ | 🚫 消除 | — |

### 4.2 平台敏感工具（如 bash）

```typescript
const bashTool = definePlatformTool({
  name: 'bash',
  description: { posix: '...', windows: '...' },
  schema: bashArgs,
  handler(args, ctx) { return executeBashCommand(args, ctx) },
})
```

`definePlatformTool` 根据 `process.platform` 自动选择描述。

### 4.3 工具单元测试

```typescript
import { testTool } from '@agenthub/sdk'

// 直接测试 handler，无需全栈
const result = await testTool(bashTool, {
  command: 'echo hello',
  cwd: '/tmp',
})

assert(result.ok === true)
assert(result.value.output.includes('hello'))
```

`testTool()` 简化：
- 构造最小 `ToolContext`（mock conversationId, workspacePath）
- 调用 `toToolDef(handler)` 再执行 handler
- 不涉及 ToolRegistry / tool-gateway / 审批流程

---

## 5. Agent 定义

### 5.1 defineAgent()

```typescript
import { defineAgent } from '@agenthub/sdk'

const myAgent = defineAgent({
  name: 'Code Reviewer',
  description: 'Reviews pull requests for code quality and security',
  systemPrompt: 'You are a senior code reviewer...',
  adapter: 'custom',
  model: {
    provider: 'openai',
    modelId: 'gpt-4o',
  },
  tools: [bashTool, fsReadTool, fsWriteTool, webFetchTool],
  vision: true,
})
```

### 5.2 Agent 类型定义

```typescript
interface SDKAgentDef {
  name: string
  description?: string
  systemPrompt: string
  adapter?: 'custom' | 'claude-code' | 'codex'
  model?: {
    provider: ModelProvider
    modelId: string
  }
  tools: SDKTool<any>[]
  vision?: boolean
  apiKey?: string
  apiBaseUrl?: string
  workspacePathAllowlist?: string[]
  mcpServerIds?: string[]
  isOrchestrator?: boolean
}
```

### 5.3 转换为现有格式

```typescript
// SDKAgent → CreateAgentArgs（用于 agent-service.createCustomAgent）
function toCreateAgentArgs(agent: SDKAgent): CreateAgentArgs {
  return {
    name: agent.name,
    description: agent.description ?? '',
    capabilities: [],  // 可从 tools 自动推导
    systemPrompt: agent.systemPrompt,
    adapterName: agent.adapter ?? 'custom',
    modelProvider: agent.model?.provider,
    modelId: agent.model?.modelId,
    toolNames: agent.tools.map(t => t.name),
    supportsVision: agent.vision ?? false,
    apiKey: agent.apiKey,
    apiBaseUrl: agent.apiBaseUrl,
    workspacePathAllowlist: agent.workspacePathAllowlist,
    mcpServerIds: agent.mcpServerIds,
    isOrchestrator: agent.isOrchestrator,
  }
}
```

### 5.4 代码量对比

**当前流程（200+ 行）**:
```typescript
// 前端/API 手动构造 CreateAgentArgs
// 每个字段需要单独处理校验
// tools 需要先注册到 ToolRegistry 再引用
```

**SDK 流程（< 50 行）**:
```typescript
const agent = defineAgent({ /* ~20 行声明式配置 */ })
await agentService.createCustomAgent(toCreateAgentArgs(agent))
```

---

## 6. 本地测试 Harness

### 6.1 createTestHarness()

```typescript
import { createTestHarness } from '@agenthub/sdk'

const harness = createTestHarness({
  // 注册被测试的工具
  tools: [bashTool, fsReadTool, fsWriteTool],
  // 配置 mock 环境
  workspace: '/tmp/test-workspace',
})

// 运行一次 mock 对话
const result = await harness.run({
  prompt: 'Run `echo hello` and write the result to output.txt',
})

// 检查结果
console.log(result.messages)         // 完整消息记录
console.log(result.toolInvocations)  // 每次工具调用：toolName, args, result, duration
console.log(result.tokenEstimate)    // 预估 token 消耗
console.log(result.workspaceSnap)    // workspace 快照（文件变更）
```

### 6.2 Harness 设计

```typescript
interface TestHarnessConfig {
  tools: SDKTool<any>[]
  workspace?: string          // 可选，real filesystem
  memory?: boolean            // 启用 memory 注入
  maxTurns?: number           // 默认 8（对齐 custom adapter）
}

interface TestRunResult {
  messages: TestMessage[]     // 完整消息记录
  toolInvocations: ToolInvocationLog[]
  tokenEstimate: TokenEstimate
  workspaceSnap: WorkspaceSnapshot
}

interface ToolInvocationLog {
  toolName: string
  args: unknown
  result: ToolResult
  durationMs: number
}

interface TokenEstimate {
  inputTokens: number
  outputTokens: number
  toolTokens: number   // 工具定义 + 结果占用的 token
}
```

### 6.3 Harness 架构

```
┌─────────────────────────────────────────────────┐
│  createTestHarness(config)                       │
│                                                  │
│  ┌─────────────────────────────────────────┐    │
│  │  MockAdapter                           │    │
│  │  - implements AgentPlatformAdapter     │    │
│  │  - 本地 tool loop (模拟 custom adapter)│    │
│  │  - 用 LLM 生成响应（可选 mock provider）│    │
│  └──────────────┬──────────────────────────┘    │
│                 │                                │
│  ┌──────────────▼──────────────────────────┐    │
│  │  ToolSandbox                           │    │
│  │  - 注册工具到 sandbox 环境              │    │
│  │  - 模拟 ToolRegistry.execute           │    │
│  │  - 捕获 per-tool 调用日志              │    │
│  └─────────────────────────────────────────┘    │
│                                                  │
│  ┌─────────────────────────────────────────┐    │
│  │  WorkspaceSandbox                       │    │
│  │  - 可选 real fs 或 in-memory fs         │    │
│  │  - 提供 workspaceSnap 快照              │    │
│  └─────────────────────────────────────────┘    │
└─────────────────────────────────────────────────┘
```

### 6.4 Mock LLM Provider

测试 harness 需要两种模式：

| 模式 | 说明 | 适用场景 |
|------|------|---------|
| **replay** | 用预设的对话脚本回放 | 确定性测试、CI |
| **live** | 连接真实 LLM（可选配置） | 集成测试、dogfooding |

Replay 模式格式：
```typescript
const replayScript: ReplayMessage[] = [
  { role: 'user', content: 'Run echo hello' },
  { role: 'assistant', content: '', tool_calls: [{ name: 'bash', args: { command: 'echo hello' } }] },
  { role: 'tool', tool_name: 'bash', result: { ok: true, value: { output: 'hello\n' } } },
  { role: 'assistant', content: 'Done.' },
]
```

---

## 7. 与现有系统的集成

### 7.1 集成点

```
┌──────────────────────────────────┐
│         @agenthub/sdk            │
│                                  │
│  defineTool() ──→ toToolDef() ──→ ToolRegistry.register()  │
│  defineAgent() ─→ toCreateAgentArgs() → AgentService       │
│  createTestHarness() → MockAgentPlatformAdapter            │
└──────────────────────────────────┘
         │                      │
         ▼                      ▼
   ToolRegistry (V9)     AgentService (V9)
   AgentRunner (V9)      AgentRegistry (V9)
```

### 7.2 向后兼容保证

1. **工具定义**: SDK 生成的 `ToolDef` 与现有 `ToolDef` 接口完全一致
2. **Agent 注册**: SDK 生成的 `CreateAgentArgs` 与现有 API 完全兼容
3. **注册流程**: SDK 工具最终调用 `ToolRegistry.register()` — 不变
4. **Adapter 接口**: `AgentPlatformAdapter` 不变 — SDK 仅辅助构建

### 7.3 增量迁移路径

```
Phase 1 ── SDK 包创建 + 核心 API
  创建 packages/agenthub-sdk/
  ├── defineTool() + toToolDef()
  ├── defineAgent() + toCreateAgentArgs()
  └── 单元测试

Phase 2 ── 测试 Harness
  ├── createTestHarness() (replay 模式优先)
  ├── ToolSandbox + WorkspaceSandbox
  └── 测试

Phase 3 ── Dogfooding: 重写 1 个内置工具
  ├── 选择一个工具（如 web_fetch 或 fs_write）用 SDK 重写
  ├── 验证行为一致（E2E 测试通过）
  └── 记录代码量减少

Phase 4 ── Dogfooding: 重写内置 Agent
  ├── 选择 1 个内置 agent 用 SDK 重写
  ├── 通过 AgentService 注册
  ├── 验证 E2E 测试
  └── 展示 200+ 行 → < 50 行
```

---

## 8. 工作量估算

### 8.1 估算明细

| # | 模块 | 文件 | 估算人日 | 说明 |
|---|------|------|---------|------|
| 1 | **包脚手架** | `package.json`, `tsconfig.json`, CI 配置 | 0.5 | pnpm workspace 引入 + 基础配置 |
| 2 | **defineTool** | `src/tool.ts`, `src/types.ts` | 1.5 | 泛型类型推导 + Zod→JSON Schema 编译 |
| 3 | **defineAgent** | `src/agent.ts` | 1 | Agent 定义 + CreateAgentArgs 转换 |
| 4 | **converter** | `src/converter.ts` | 1 | SDKTool → ToolDef, SDKAgent → CreateAgentArgs |
| 5 | **Test Harness (replay)** | `src/test-harness.ts` | 3 | Mock adapter + ToolSandbox + WorkspaceSandbox |
| 6 | **Test Harness (live)** | (同上扩展) | 1 | 可选 LLM provider 集成 |
| 7 | **单元测试** | `tests/*.test.ts` | 1.5 | tool/agent/harness 各维度 |
| 8 | **Dogfooding: 工具** | — | 1 | 重写 1 个内置工具 + E2E 验证 |
| 9 | **Dogfooding: Agent** | — | 1 | 重写 1 个内置 agent + E2E 验证 |
| 10 | **文档 + 示例** | `docs/`, `examples/` | 1 | README, API 文档, 使用示例 |

### 8.2 总估算

| 口径 | 人日 |
|------|------|
| POC 最小集（Phase 1-2：核心 API + Harness） | **7 人日** |
| POC 完整集（Phase 1-4：含 Dogfooding） | **12 人日** |
| 生产化（含完整测试 + CI + 文档） | **15 人日** |

### 8.3 依赖

| 依赖 | 类型 | 说明 |
|------|------|------|
| `zod` | 运行时依赖 | SDK 已经使用，无新增成本 |
| `zod-to-json-schema` | 运行时依赖 | 轻量库，~2KB gzipped，106 stars |
| `V9 ToolRegistry` | 集成依赖 | 现有，不变 |
| `V9 AgentService` | 集成依赖 | 现有，不变 |
| `V9 MockAdapter` | 参考来源 | 参考模式 |

---

## 9. 关键风险与缓解

### 9.1 风险矩阵

| # | 风险 | 等级 | 影响 | 缓解措施 |
|---|------|------|------|---------|
| R1 | **SDK Agent 行为与手工定义不一致** | 🔴 **高** | 用户信任度下降，E2E 失败 | Phase 3-4 的 dogfooding 必须通过全部现有 E2E 测试；replay 测试覆盖边缘 case |
| R2 | **Zod→JSON Schema 编译丢失语义** | 🟠 **中** | LLM API 收到的 tool 声明不精确 → 调用错参数 | 使用成熟库 `zod-to-json-schema` + POC 阶段对比编译结果与手工 JSON Schema |
| R3 | **Test Harness 过于简化，无法模拟真实 adapter 行为** | 🟠 **中** | 开发者信任度低，仍回退全栈测试 | Harness 提供 replay + live 双模式；replay 用于 CI，live 用于验收 |
| R4 | **SDK 增加构建步骤，破坏 `pnpm dev`** | 🟡 **低** | 开发体验退化 | SDK 为纯 TypeScript 包（无编译步骤），利用 Next.js turbopack 自动发现<br>TS 路径通过 tsconfig paths 映射 |
| R5 | **已有工具迁移后行为有细微差异** | 🟡 **低** | 回归 bug | 每个重写工具运行现有 E2E 测试<br>确保 toolRegistry.execute 路径不变 |
| R6 | **API 设计过于复杂** | 🟡 **低** | 违背 POC 初衷 | POC 阶段必须验证「< 50 行定义 agent」的 success criteria<br>如果 API 更复杂，直接 kill |

### 9.2 失败条件

| # | 条件 | 决策 |
|---|------|------|
| F1 | `defineTool()` API 比直接编写 `ToolDef` 更复杂 | ❌ KILL |
| F2 | Test Harness 无法运行简单的工具调用场景 | ❌ KILL |
| F3 | SDK 生成的 agent 在 E2E 测试中行为不一致 | ❌ KILL (Fix before proceed) |
| F4 | SDK 增加 `pnpm dev` 编译步骤 > 3 秒 | ❌ KILL |
| F5 | Dogfooding 无法达到 < 50 行 agent 定义的目标 | ⚠️ 重新评估 scope |

---

## 10. 验证计划

### 10.1 POC 验证步骤

```
Step 1 ── 单元测试
  ├── defineTool 生成正确的 ToolDef (name/description/parameters/handler)
  ├── toToolDef 的 JSON Schema 与手工编写一致
  ├── defineAgent 生成正确的 CreateAgentArgs
  └── handler 中 args 类型正确推导

Step 2 ── Test Harness 测试
  ├── replay 模式能执行预设脚本
  ├── toolInvocationLog 记录完整
  ├── workspaceSnap 正确
  └── tokenEstimate 非负

Step 3 ── Dogfooding 工具
  ├── 选 webFetchTool 或 fsWriteTool 用 SDK 重写
  ├── SDK 版通过现有 E2E 测试
  └── 代码量减少 ≥ 50%

Step 4 ── Dogfooding Agent
  ├── 选 1 个内置 agent 用 SDK 重写
  ├── 通过 AgentService 注册
  ├── 功能完整运行
  └── 代码量 ≤ 50 行
```

### 10.2 验收条件对照

| POC 成功标准 | 验证方法 | 通过标准 |
|-------------|---------|---------|
| 1. Agent 定义 < 50 行 | 统计 dogfooding 代码行数 | 不含注释、import < 50 行 |
| 2. 编译期 Schema 验证 | 传入错误类型到 handler | IDE 报类型错误 |
| 3. 本地 Test Harness | 运行 replay 测试 | 无需全栈，< 1s 完成 |
| 4. Per-tool 调用日志 | Harness result.toolInvocations | 含 toolName, args, result, durationMs |
| 5. 与 V9 API 兼容 | E2E 测试 | 全部通过 |
| 6. Dogfooding 验证 | 重写工具+agent | E2E 通过 |

---

## 11. Dogfooding 计划

### 11.1 候选工具（选 1 个重写）

| 工具 | 行数 | SDK 估算行数 | 复杂度 |
|------|------|-------------|--------|
| `web_fetch` | 250 | ~100 | 🟡 中（SSRF 逻辑复杂，但工具定义简单） |
| `fs_write` | 138 | ~80 | 🟢 低（审批逻辑在 handler 内） |
| `fs_list` | — | ~40 | 🟢 低（简单工具） |

**推荐**: `fs_write` — 工具定义简洁，审批逻辑涉及 pendingWrites 不需要重写。

### 11.2 候选 Agent（选 1 个重写）

| Agent | 当前定义模式 | SDK 估算 |
|-------|-------------|---------|
| 内置「Code Agent」 | 手动构造 agent row | ~40 行 |
| 内置「Debug Agent」 | 手动构造 agent row | ~45 行 |

**推荐**: 选择 toolNames 较少的内置 agent，简化验证。

---

## 附录：关键技术选择

| 选择 | 方案 | 理由 |
|------|------|------|
| Schema 库 | `zod` | 项目已有，零额外依赖 |
| Zod→JSON Schema | `zod-to-json-schema` | 成熟稳定，106 stars，MIT 协议 |
| 包管理器 | pnpm workspace | 项目已有 |
| TS 路径映射 | tsconfig paths `@agenthub/sdk` | 延续 `@/server` 模式 |
| 测试框架 | vitest | 项目已有 |
| 发布策略 | 同一 repo monorepo | 开发期通过 tsconfig paths 引用 |

## 附录：复用 vs 新写决策表

| 功能 | V9 资产 | 决策 | 理由 |
|------|---------|------|------|
| 工具执行 | `toolRegistry.execute()` | ✅ **复用** | 执行路径不变 |
| 工具注册 | `ToolRegistry.register()` | ✅ **复用** | SDK 生成 ToolDef 后注册到此 |
| Agent 注册 | `agent-service.createCustomAgent()` | ✅ **复用** | SDK 生成 CreateAgentArgs 后调用 |
| Agent 适配器 | `AgentPlatformAdapter` | ✅ **复用** | Harness 实现此接口 |
| 事件类型 | `StreamEvent` | ✅ **复用** | Harness 产生 StreamEvent 格式 |
| 类型安全工具定义 | — | 🆕 **新写** | SDK 核心价值 |
| 测试 Harness | — | 🆕 **新写** | POC 验证目标 |
| Zod→JSON 编译 | — | 🆕 **新写** | 基于 zod-to-json-schema |
| 本地 ToolSandbox | — | 🆕 **新写** | 独立于 DB 的沙箱 |
