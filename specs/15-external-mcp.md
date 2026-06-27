# Spec 15 — 外部 MCP 工具接入

> 让**任意 adapter** 的 Agent 接入「用户配置的外部 MCP server」,把工具扩展统一到 MCP 协议上,而不必为每个能力手写内置工具。
>
> **状态: P0/P1 已落地，P2 基本落地。** 已实现全局 `mcp_servers` 数据模型、`agents.mcpServerIds` opt-in、设置页 server 管理与 listTools 预览、Agent 创建/编辑勾选、Claude Code / Codex SDK adapter 接线，以及 custom adapter MCP client。P2 的 `trust='ask'` per-tool-per-conversation 审批门已覆盖 custom 与 Claude Code；Codex 仅暴露 `trust='always'` stdio server。危险 stdio command 会在登记/更新时提示并要求确认；custom SSE 连接已加入 bounded idle pool；SSE 支持静态 headers、OAuth `client_credentials`，以及浏览器 OAuth Authorization Code + PKCE 流。

主要源文件:`src/server/mcp-service.ts` · `src/server/external-mcp-client.ts` · `src/app/api/mcp-servers/**` · `src/components/settings-dialog.tsx` · `src/components/create-agent-dialog.tsx` · `src/server/adapters/custom-agent-adapter.ts` · `src/server/adapters/claude-code-adapter.ts` · `src/server/adapters/codex-adapter.ts`

---

## 1. 现状与动机

| Adapter | 工具机制 | 是不是 MCP client | 能接外部 MCP 吗 |
|---|---|---|---|
| `custom` | OpenAI function-calling + 内部 `toolRegistry` + 外部 MCP client | ✅ P1: per-run client | ✅ P1: stdio / SSE |
| `claude-code` | SDK 预置工具 + 进程内 `createSdkMcpServer`(`agenthub`) + 外部 MCP | ✅(SDK 自带) | ✅ P0: stdio / SSE |
| `codex` | Codex 内置 + 外部 stdio MCP(`agenthub` + opt-in servers) | ✅(SDK 自带) | ✅ P0: stdio; P2: 仅 `trust='always'` |

**问题**:P0 之前三者都只挂了内部 `agenthub` 一个 MCP server,没有「让用户接第三方 MCP server(filesystem / github / postgres / 自建…)」的路径;`custom` 连 MCP client 底子都没有。P0 已解决 SDK adapter 的外部 server opt-in 路径;P1 已补 custom adapter MCP client。

**动机**:① 接入 MCP 生态 → 工具扩展不再靠手写;② 统一三个 adapter 的扩展入口;③ 复用现有 `tool.call`/`tool.result` 事件,不破坏契约。

---

## 2. 目标 / 非目标

**目标**
- 用户可在「设置」里登记外部 MCP server(stdio / SSE),并在 Agent 上勾选启用(像勾 `toolNames`)。
- **分期统一支持**:P0 支持 claude-code / codex 接线(SDK 本就是 MCP client);P1 为 custom 新建 MCP 客户端层。
- MCP 工具调用复用现有 StreamEvent,无新事件类型。
- 有明确的**信任/沙箱**模型(外部 MCP 会绕过现有沙箱,见 §6)。

**非目标(首版)**
- 不替换内置工具(`agenthub` server 仍是内部桥接,见 spec 05/07)。
- 不做 MCP server 的**发布/托管**(AgentHub 仍只作为 MCP client)。
- 首版不做交互式浏览器 OAuth-flow 鉴权的远程 MCP；SSE 支持静态 headers、OAuth `client_credentials`，以及浏览器 OAuth Authorization Code + PKCE 流。
- P0 不为 custom adapter 暴露外部 MCP 工具;P1 已补 custom adapter MCP 工具暴露。
- P0 不实现 per-tool-per-conversation 的 `ask` 审批门;当前 `trust` 先作为持久化/展示字段。

---

## 3. 数据模型(推荐方案)

镜像「工具」的模型:**全局定义 server,Agent 按需 opt-in**。

**新表 `mcp_servers`**:

```
id            text PK       // mcp_xxx
name          text unique   // 命名空间用,见 §5;仅 [a-z0-9_]
transport     'stdio' | 'sse'
command       text?         // stdio: 可执行(经平台白名单/校验)
args          json string[] // stdio
env           json record?  // stdio: 附加环境变量(白名单,见 §6)
url           text?         // sse: 端点
headers       json record?  // sse: 静态请求头(放 API key 等)
authType      'none' | 'oauth_client_credentials' // 默认 'none'
oauthClientId text?        // SSE client_credentials
oauthClientSecret text?    // SSE client_credentials
oauthScope    text?        // SSE client_credentials optional scope
trust         'always' | 'ask'   // 默认 'ask',见 §6
enabled       boolean       // 全局开关
createdAt     integer
```

**`agents` 增列**:`mcpServerIds: json string[]`(默认 `[]`)——该 Agent 启用哪些 server,语义同 `toolNames`。

> **已定**:全局 `mcp_servers` 表 + per-agent `mcpServerIds` 引用(define-once-reuse、密钥集中管理、与 `toolNames` 模型一致)。不用 per-agent 内联(会重复配置 + 密钥分散)。

---

## 4. 各 Adapter 的接入方式

```
                       启用的 mcp_servers(按 agent.mcpServerIds 解析)
                                     │
        ┌────────────────────────────┼────────────────────────────┐
        ▼                            ▼                            ▼
  claude-code:接线              codex:接线                custom:造客户端
  query() 的 mcpServers        config.mcp_servers          新建 MCP client 层
  里追加这些 server            里追加这些 server           (见下)
  (SDK 自管连接+工具暴露)      (Codex 自管)               
```

- **claude-code(P0 已实现)**:把启用的 server 转成 SDK 的 `mcpServers` 配置项,与现有 `agenthub`(进程内)并列传入 `query()`。stdio / SSE 连接由 SDK 自管。**主要是格式转换 + 接线**。
- **codex(P0/P2 已实现)**:把启用且 `trust='always'` 的 stdio server 加进 `config.mcp_servers`(与现有 `agenthub` 并列)。Codex runtime 自管。Codex SDK 当前配置只接 stdio 且没有 AgentHub per-tool approval 回调,所以 SSE rows 和 `trust='ask'` rows 会被跳过。
- **custom**:**新建 MCP 客户端层**(`@modelcontextprotocol/sdk` 已是依赖):
  1. run 开始:对每个启用的 server 建 `Client` + transport(`StdioClientTransport` / `SSEClientTransport`)并 `connect`；SSE transport 可使用静态 headers 或 SDK OAuth `ClientCredentialsProvider`。
  2. `listTools()` → 转成 OpenAI function-calling tool(名字加命名空间前缀,见 §5),**合并进**现有 `apiTools`。
  3. tool loop 里:工具名命中 `mcp__` 前缀 → 按 `trust` 处理审批后路由到对应 `client.callTool(...)`;否则走 `toolRegistry.execute`(现状不变)。
  4. run 结束 / abort:`close()` 所有 client,stdio 杀进程树(复用 `killProcessTree`,spec 11)。

---

## 5. 工具命名与事件(契约影响:最小)

- **命名空间**:外部 MCP 工具统一命名 `mcp__<serverName>__<toolName>`(对齐 claude-code/codex SDK 既有约定,如 `mcp__agenthub__write_artifact`),避免与内置工具冲突。`agenthub` 是内置 MCP bridge 的保留命名空间,外部 server 不能使用。
- **事件**:MCP 工具调用复用现有 `tool.call` / `tool.result`(`specs/02`),`toolName` 用命名空间名。**不新增 StreamEvent,不破坏前端 reducer**。
- **artifact**:外部 MCP 工具一般不产 AgentHub 产物;不触发 `artifact.create`(除非它显式返回 `artifactId` 并被约定识别——首版不做)。

---

## 6. 安全 / 信任模型（重点,§5 张力点）

外部 MCP server **运行任意代码(stdio)或访问外部网络(sse)**,**绕过 AgentHub 的 workspace 沙箱 + Bash 黑名单**。这是本特性最大的安全口子,必须显式设计:

1. **显式 opt-in 两道**:server 由用户**手动登记**;Agent 由用户**手动勾选**。默认不启用任何外部 MCP。
2. **trust 级别**:
   - `always`:直接放行(用户明确信任的 server)。
   - `ask`(默认):custom / Claude Code adapter MCP 工具调用走**审批门**(`pending-mcp-tool-approvals`)。**粒度 = per-tool-per-conversation**:某 `mcp__server__tool` 在一次会话内**首次**调用时弹审批,批准后该会话内该工具免再问;拒绝则该次调用返回 `isError`。(每次都问太吵;整个 server 一次批又太粗——同一 server 可能既有安全的读、又有危险的写。)Codex 当前跳过 `trust='ask'` 外部 MCP server。
3. **stdio 收敛**:子进程 `cwd` 尽量限定到 workspace 的 effective cwd;`env` 走白名单(复用 `buildChildProcessEnv`);登记/更新时会对 shell wrapper、递归删除、encoded PowerShell、download-and-execute 等高风险 command/args 生成提示,medium/high 必须显式确认。
4. **失败隔离**:某 server 连接/调用失败 → 该 server 工具标记不可用 + 警告,**不崩整个 run**。
5. **中止**:`AbortSignal` 触发时关闭所有 MCP 连接、杀 stdio 进程树。
6. **明确告知**:文档与 UI 必须写明「**外部 MCP 不在 AgentHub 的沙箱保证范围内**」,这是用户授予的信任。

> 注:claude-code/codex 把沙箱委托给各自 SDK(canUseTool / Codex sandbox);custom 的 MCP 工具**不经我们的沙箱**——这是 custom 接 MCP 的固有代价,§6.2/§6.3 的审批门是主要缓解。

---

## 7. 生命周期 / 并发

- **custom**:stdio 保持 **per-run 连接 + 结束 teardown**(避免常驻本地子进程扩大风险);SSE 连接使用 bounded in-memory idle pool,按 server/config key 复用,tool error / config change 后驱逐。
- **claude-code / codex**:连接由 SDK 自管(随 query / thread)。
- stdio server 是子进程 → 必须保证 run 结束/中止时清理(否则泄漏进程),复用 spec 11 的子进程清理。

---

## 8. 配置 UI(出口,细节另议)

- **设置面板**(P0/P2 已实现):MCP server 管理——增/删/改/启停。敏感字段(headers/env/OAuth client secret 里的 key)按现有 key 管理思路存 DB(不引 keychain,见 CLAUDE.md §5.4),并可用 `${ENV_NAME}` 占位引用环境变量。SSE auth 可选择 static headers 或 OAuth `client_credentials`；stdio command 风险提示使用非持久确认,不新增 DB 字段。
- **测试连接 / listTools 预览**:P2 已实现。设置页可对单个 server 发起一次性 connect/listTools,展示 `mcp__server__tool` 导出名;失败以结构化错误展示,不调用工具。
- **Agent builder**(P0 已实现):勾选本 Agent 启用哪些 server(形如 `AVAILABLE_TOOLS` 的多选)。默认不启用任何外部 MCP。

---

## 9. 影响面 / 需同步的 spec

- `05-adapter-interface` — 三 adapter 的 MCP 接入方式
- `07-tools` — MCP 工具命名空间 + 与内置工具的关系
- `08-db-schema` — `mcp_servers` 表 + `agents.mcpServerIds` 列(需 `pnpm db:push`)
- `10-agent-builder` — Agent 勾选 MCP server
- `09-frontend-architecture` — 设置面板 MCP 管理
- `11-platform` — stdio MCP 子进程的跨平台启动/清理
- `CLAUDE.md §5` — 安全约束新增「外部 MCP 信任模型」(改安全约束需讨论)

---

## 10. 分期建议

| 阶段 | 内容 | 成本 |
|---|---|---|
| **P0** | 数据模型(`mcp_servers` + `agents.mcpServerIds`)+ **claude-code/codex 接线** + 全局 server 配置 + agent 选用 | ✅ 已实现 |
| **P1** | **custom 的 MCP 客户端层**(连接 / listTools / 名字空间 / loop 路由 / 清理) | ✅ 已实现 |
| **P2** | `ask` 审批门、SSE/OAuth、连接池、危险命令提示 | 已实现: custom/Claude `trust='ask'` gate, Codex skips `ask`, settings preview, dangerous command prompts, custom SSE pool, SSE OAuth `client_credentials`, browser OAuth Authorization Code + PKCE |

> 即「先让真 agent 平台(claude-code/codex)接上外部 MCP(便宜),再补 custom(贵)」。当前 P0/P1 均已完成,custom/Claude P2 审批门、Codex `trust='always'` 收敛、设置页 listTools 预览、reserved namespace、危险命令提示、custom SSE pool、SSE OAuth `client_credentials` 与 browser OAuth Authorization Code + PKCE 已落地;后续重点转向新增 provider smoke 和更细的安全硬化。

---

## 11. 决策记录（已定 2026-06-04;实现仍按 §6 安全约束讨论后进行）

1. **配置模型** → 全局 `mcp_servers` 表 + `agents.mcpServerIds` 引用。define-once-reuse、密钥集中、与 `toolNames` 一致;不用 per-agent 内联。
2. **`ask` 审批粒度** → **per-tool-per-conversation**(见 §6.2):首次调用某工具弹审批,本会话内记住。兼顾安全与可用(每次问太吵、整 server 批太粗)。
3. **custom 是否首版做** → **否**。首版只上 **P0(claude-code/codex 接线 + 数据模型 + UI)**;custom 的 MCP 客户端(P1)等 P0 跑通、安全模型经实践验证后再投入——它成本高、且最受「沙箱被绕过」影响。
4. **stdio 命令白名单** → **不做硬白名单**(MCP server 命令五花八门,枚举不现实)。改为登记时**完整展示 command/args/env** + 要求显式「我信任此 server」确认 + 明确警告「它在沙箱外、以 app 权限运行」。本地单用户场景下「用户登记 = 知情同意」(等价于自己在终端跑),符合 §5.4 不过度加固的取向。
5. **密钥脱敏** → headers/env 密钥**存 DB**(同 `app_settings`,不引 keychain,§5.4);UI **脱敏显示**(只露后几位,列表接口不回明文);并支持值里写 `${ENV_NAME}` 占位以引用 `.env.local`(免在 DB 存明文)。MCP 密钥是 per-server 维度,**不**套用 LLM 的三层 key 优先级。

## 12. P0 验收点

- `src/db/bootstrap.ts` 创建 `mcp_servers` 表,并为 `agents` 增加默认 `[]` 的 `mcp_server_ids` 列。
- `src/server/mcp-service.ts` 提供全局 MCP server CRUD,删除 server 时清理 Agent 上的悬空引用。
- `src/app/api/mcp-servers/**` 暴露设置页使用的 REST API。
- `src/components/settings-dialog.tsx` 提供 MCP server 增/删/改/启停 UI,并显示沙箱外运行的信任边界。
- `src/components/create-agent-dialog.tsx` 提供 Agent 级外部 MCP server opt-in UI,默认不勾选。
- `src/server/agent-runner.ts` 按 `agent.mcpServerIds` 解析启用且存在的 server rows,注入 AdapterInput。
- `src/server/adapters/claude-code-adapter.ts` 将 stdio / SSE rows 转为 Claude Code SDK `mcpServers`。
- `src/server/adapters/codex-adapter.ts` 将 stdio rows 转为 Codex SDK `config.mcp_servers`;SSE rows 当前跳过。
