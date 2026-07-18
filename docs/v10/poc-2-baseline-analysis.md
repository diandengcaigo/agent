# POC-2 基线分析 — 可复用现有代码组件清单

> **POC**: Self-Improving Agent — Prompt Auto-Tuning with Approval Gate  
> **分析日期**: 2026-07-18  
> **基线版本**: V9 post-GA (`v9.0.0-post4`)

---

## 目录

1. [分析范围](#1-分析范围)
2. [技能版本管理 — `skill-service.ts`](#2-技能版本管理)
3. [审批门禁 — `paac-approval-service.ts` / `paac-task-service.ts`](#3-审批门禁)
4. [Agent 运行记录 — `agent-runner-execution.ts` / `run-service.ts`](#4-agent-运行记录)
5. [证据交换 — `customer-validation-service.ts` (V9)](#5-证据交换)
6. [Agent 配置 — `agent-service.ts`](#6-agent-配置)
7. [复用决策表](#7-复用决策表)
8. [复用占比估算](#8-复用占比估算)
9. [依赖关系图](#9-依赖关系图)
10. [实施优先级](#10-实施优先级)
11. [风险与注意事项](#11-风险与注意事项)

---

## 1. 分析范围

| # | 组件 | 文件路径 | POC-2 用途 | 分析结论 |
|---|------|---------|-----------|---------|
| 1 | **Skill Service** | `src/server/skill-service.ts` | prompt 快照版本化 + 自动调优后的 skill 版本创建 | ✅ 核心复用 |
| 2 | **PAAC 审批门禁** | `src/server/paac-approval-service.ts`, `paac-task-service.ts`, `paac-event-service.ts` | prompt 变体提交后的审批门禁（拒绝自动应用） | ✅ 核心复用 |
| 3 | **Agent Run 记录** | `src/server/agent-runner-execution.ts`, `run-service.ts`, `agent-runner.ts` | run 结果记录、成功/失败判定、token 消耗 | ✅ 核心复用 |
| 4 | **V9 证据框架** | `src/server/v9/customer-validation/customer-validation-service.ts` | 执行证据链路追踪、feedback 闭环 | ⚠️ 参考设计模式 |
| 5 | **Agent 配置** | `src/server/agent-service.ts` | agent prompt / 配置存储 | ✅ 直接复用 |
| 6 | **Feedback Service** | `src/server/feedback-service.ts` | 用户反馈收集、匿名指标 | ✅ 直接复用 |
| 7 | **Dispatch Run Evidence** | `src/server/dispatch-run-evidence.ts` | 执行证据（文件写入、命令执行）的记录 | ⚠️ 参考设计模式 |

---

## 2. 技能版本管理

### 2.1 接口摘要 — `skill-service.ts`

```typescript
// ─── 匹配与注入 ───
async function matchSkillsForAgent(agentId: string, message: string): Promise<AgentSkillRow[]>
// 按 use_count * success_rate 排序，返回最多 3 个匹配技能

function renderSkillsForPrompt(skills: AgentSkillRow[]): string
// 将技能序列化为 XML <agent_skills> 块注入 system prompt

// ─── 反馈记录 ───
async function recordSkillUse(skillId: string, success: boolean): Promise<void>
// 记录单次使用结果，滚动更新 useCount + successRate

// ─── CRUD ───
async function upsertSkill(skill: Omit<AgentSkillRow, 'id' | 'useCount' | ...> & { id?: string }): Promise<AgentSkillRow>
// 新建或更新 skill（含审计事件记录）

async function deleteSkill(id: string): Promise<AgentSkillRow>
// 删除 skill（含审计事件记录 + 事务回滚）
```

### 2.2 DB Schema — `agent_skills` 表

```sql
CREATE TABLE agent_skills (
  id              TEXT PRIMARY KEY,
  agent_id        TEXT REFERENCES agents(id),
  name            TEXT NOT NULL,
  description     TEXT NOT NULL,
  content         TEXT NOT NULL,
  trigger_keywords TEXT NOT NULL DEFAULT '[]',
  tags            TEXT NOT NULL DEFAULT '[]',
  use_count       INTEGER NOT NULL DEFAULT 0,
  success_rate    REAL NOT NULL DEFAULT 0,
  last_used_at    INTEGER,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL
);
```

### 2.3 关键设计点

| 特性 | 说明 |
|------|------|
| **事务安全** | `upsertSkill` / `deleteSkillOn` 均在 db.transaction 内执行，审计失败时回滚（已验证 `skill-service.rollback.test.ts`） |
| **审计跟踪** | 每次 upsert/delete 触发 `recordAuditEventOn`，记录变更摘要到 control_plane 审计表 |
| **评分机制** | 滚动窗口式 `successRate` 计算：`(oldRate * (n-1) + (success ? 1 : 0)) / n` |
| **内容截断** | `truncateToTokens` 保守估算：中文 2 char/token，英文 4 char/token，溢出加截断标记 |
| **全局技能** | `agent_id IS NULL` 的技能对所有 agent 可见 |

### 2.4 POC-2 复用分析

**复用方式**: 直接复用 + 新增「版本化」扩展

| POC-2 需求 | 现有能力 | 差距 | 解决方式 |
|-----------|---------|------|---------|
| Prompt 变体提交 | `upsertSkill()` 可以新建/更新 | 无「父版本」引用；无版本号 | 在 `content` 字段加版本元数据，或新加 `parent_skill_id` 列 |
| 版本回滚 | 无原生版本历史 | 每次 upsert 覆盖 `content` | 新增 `skill_versions` 表（参考 `artifacts` 表的 version 模式），或利用 `content` 字段嵌入版本号 |
| 成功率追踪 | `recordSkillUse()` + `successRate` | `successRate` 是全局滚动值，非 per-version | 在 `skill_versions` 表存储 per-version 成功率 |
| 回滚 < 1 秒 | 数据库单行 upsert | 需要快速切换 | 直接 UPDATE skill 表 = O(1)，< 1ms |

---

## 3. 审批门禁

### 3.1 接口摘要 — PAAC 体系

有三个文件构成完整的审批门禁系统：

#### `paac-approval-service.ts` — 项目级审批

```typescript
// ─── 审批生命周期 ───
async function createProjectApproval(input: CreateProjectApprovalInput): Promise<ProjectApprovalRow>
  // input: { projectId, taskId?, riskLevel, request }
  // 创建审批请求，状态: REQUESTED

async function resolveProjectApproval(id: string, input: ResolveProjectApprovalInput): Promise<ProjectApprovalRow>
  // input: { expectedVersion, status: APPROVED|REJECTED|CANCELLED, resolvedBy, decisionReason? }
  // 乐观锁版本检查 (expectedVersion)

async function executeApproval(id: string, input: ExecuteApprovalInput): Promise<ProjectApprovalRow>
  // 只有 APPROVED 的审批才能执行 → EXECUTED

async function expireApproval(id: string, input: ExpireApprovalInput): Promise<ProjectApprovalRow>
  // 只有 REQUESTED 的才能过期 → EXPIRED

// ─── 查询 ───
async function listProjectApprovals(projectId: string): Promise<ProjectApprovalRow[]>
async function getProjectApproval(id: string): Promise<ProjectApprovalRow | null>
```

#### `paac-task-service.ts` — 项目级任务

```typescript
async function createProjectTask(input: CreateProjectTaskInput): Promise<ProjectTaskRow>
  // 支持 dependsOnTaskIds → 自动 derive 初始状态 (READY vs WAITING_DEPENDENCY)
async function claimReadyProjectTask(input: ClaimReadyProjectTaskInput): Promise<ProjectTaskRow | null>
  // 乐观锁租赁 (leaseOwner, leaseExpiresAt)
async function completeProjectTask(id: string, input: CompleteProjectTaskInput): Promise<ProjectTaskRow>
  // 完成时自动 unlockDownstreamTasks
```

#### `paac-event-service.ts` — 项目级事件日志

```typescript
async function appendProjectEvent(input: AppendProjectEventInput): Promise<ProjectEventRow>
  // 幂等 (idempotencyKey)，自动写入 outbox
async function listProjectEvents(projectId: string): Promise<ProjectEventRow[]>
async function listProjectEventsAfter(projectId: string, afterOrdinal: number): Promise<ProjectEventRow[]>
```

### 3.2 DB Schema

```sql
-- project_approvals 表核心列
CREATE TABLE project_approvals (
  id              TEXT PRIMARY KEY,
  project_id      TEXT REFERENCES projects(id),
  task_id         TEXT,
  status          TEXT NOT NULL,  -- REQUESTED | APPROVED | REJECTED | EXECUTED | EXPIRED | CANCELLED
  risk_level      TEXT NOT NULL,
  request         TEXT NOT NULL,  -- JSON: 审批请求内容
  resolved_by     TEXT,
  decision_reason TEXT,
  version         INTEGER NOT NULL DEFAULT 1,  -- 乐观锁
  created_at      INTEGER NOT NULL,
  resolved_at     INTEGER
);

-- project_tasks 表核心列
CREATE TABLE project_tasks (
  id              TEXT PRIMARY KEY,
  project_id      TEXT REFERENCES projects(id),
  title           TEXT NOT NULL,
  status          TEXT NOT NULL,  -- READY | RUNNING | COMPLETED | FAILED | WAITING_DEPENDENCY
  kind            TEXT,
  assignee_agent_id TEXT,
  lease_owner     TEXT,
  lease_expires_at INTEGER,
  version         INTEGER NOT NULL DEFAULT 1,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  completed_at    INTEGER
);
```

### 3.3 关键设计点

| 特性 | 说明 |
|------|------|
| **乐观锁** | 所有写操作通过 `expectedVersion` 做版本检查，避免并发冲突 |
| **状态机** | `REQUESTED → APPROVED → EXECUTED` 或 `REQUESTED → REJECTED`，严格的转换检查 |
| **审计集成** | 每次状态变更触发 `recordAuditEvent`（fire-and-forget） |
| **事件溯源** | `paac-event-service.ts` 提供不可变事件日志 + outbox 模式 |
| **依赖管理** | `paac-task-service.ts` 的 `unlockDownstreamTasks` 在任务完成时自动推进下游 |

### 3.4 POC-2 复用分析

**复用方式**: 直接复用 PAAC 审批门禁，新建 `prompt_approvals` 或扩展现有模式

| POC-2 需求 | 现有能力 | 差距 | 解决方式 |
|-----------|---------|------|---------|
| Prompt 变体审批 | `createProjectApproval` + `resolveProjectApproval` | 当前绑定 project_id，POC-2 需要 skill-level 审批 | 扩展 `projectApprovals.request` JSON 字段包含 prompt diff + skillId |
| 审批门禁防止自动应用 | `status: REQUESTED → 等待决议` | 需要自动触发审批创建（非手动） | 在 `recordSkillUse` 失败率超阈值时自动调用 `createProjectApproval` |
| 策略审批 | `riskLevel` 字段支持 | 无自动化策略规则 | 利用 `riskLevel` + `request` JSON 实现三档策略：auto-approve / human-review / block |
| 审批进程 < 5 分钟 | 纯数据库写入 = 毫秒级 | 人类审批是异步的 | 审批创建后触发通知（已有多通道 `broadcastToMatchingChannels`），人类操作不阻塞 pipeline |
| 回归检测中止 | 无直接"停止"机制 | 检测到回归后需 HALT 自动调优 | 用 `expireApproval` 取消待审批变体 + 设置全局 mutate lock flag |

---

## 4. Agent 运行记录

### 4.1 接口摘要

#### `agent-runner.ts` — 入口

```typescript
export const AgentRunner = {
  run(args: RunArgs): { runId: string; promise: Promise<RunResult> }
  abort(runId: string): boolean
}

// 内部两条分支:
async function executeSimpleRun(...)    // 普通 agent
async function executeOrchestratorRun(...)  // orchestrator agent (三阶段)
```

#### `agent-runner-execution.ts` — Orchestrator 执行层

```typescript
async function executeOrchestratorRun(    // Orchestrator 的 DAG 执行引擎
  runId: string, signal, args, agent, workspace, userPrompt, attachments, services
): Promise<RunExecutionResult>

async function executeDag(                // DAG 执行: 并行子任务 + 依赖管理
  plan: DispatchPlanItem[], ctx: DagContext
): Promise<{ results: Map<string, DispatchTaskResult>; conflicts: FileWriteConflict[] }>

async function runChildTask(              // 单个子任务执行 (含重试 4 次)
  task: DispatchPlanItem, upstream, plan, ctx
): Promise<DispatchTaskResult>

function evaluateChildTaskResult(         // 任务结果评估 (TaskResultReport + evidence)
  task: DispatchPlanItem, result: DispatchTaskResult, evidence
): DispatchTaskResult
```

#### `run-service.ts` — Run 生命周期

```typescript
async function createRun(runId: string, args: RunArgs, agentId: string): Promise<void>
// 插入 agent_runs 表，status: 'created'

async function finalizeRun(runId, args, status, result, error?): Promise<RunResult>
// 更新 agent_runs 表最终状态 + 触发 retro + 广播通知

async function completeRun(...)   // status = 'complete'
async function failRun(...)       // status = 'failed'
async function abortRun(...)      // status = 'aborted'
async function pauseRun(runId)    // status = 'waiting_approval'
async function resumeRun(runId)   // status = 'running' → 'running'
```

#### `agent-runner-types.ts` — 核心类型

```typescript
interface RunArgs {
  agentId: string
  conversationId: string
  triggerMessageId: string
  parentRunId?: string
  overridePrompt?: string
  requireTaskReport?: boolean
  parentSignal?: AbortSignal
  dispatchTaskRowId?: string
  childTaskContext?: ChildTaskContext
}

interface RunResult {
  runId: string
  status: 'complete' | 'failed' | 'aborted'
  error?: string
  artifactIds: string[]
  outputMessageIds: string[]
  outputArtifacts: Record<string, string>
  taskReport?: TaskResultReport
  taskStatusReport?: AgentTaskStatusToolReport
}
```

#### `dispatch-run-evidence.ts` — 执行证据

```typescript
interface RunFileEvidence { path, absolutePath, bytes?, applied?: 'auto'|'review' }
interface RunCommandEvidence { command, cwd, exitCode, timedOut, isError, error?, prepare? }
interface RunToolEvidence { fileWrites: RunFileEvidence[]; commands: RunCommandEvidence[] }

function recordRunFileWrite(runId, evidence): void
function recordRunCommand(runId, evidence): void
function getRunToolEvidence(runId): RunToolEvidence
function clearRunToolEvidence(runId): void
```

### 4.2 DB Schema — `agent_runs` 表

```sql
CREATE TABLE agent_runs (
  id              TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  agent_id        TEXT NOT NULL,
  trigger_message_id TEXT,
  status          TEXT NOT NULL,  -- created | running | waiting_approval | complete | failed | aborted | cancelled
  parent_run_id   TEXT,
  error           TEXT,
  started_at      INTEGER NOT NULL,
  finished_at     INTEGER
);
```

### 4.3 关键设计点

| 特性 | 说明 |
|------|------|
| **完成通知** | `broadcastToMatchingChannels` — 支持多通道推送（IM/WebSocket） |
| **自动 Retro** | `generateRetro` 在 run 完成后自动触发 |
| **子任务执行** | `runChildTask` 支持最多 4 次重试 + 证据聚合（`mergeRunToolEvidence`） |
| **运行暂停/恢复** | `waiting_approval` 状态 + `run.pause` / `run.resume` 事件 |
| **Semaphore 控制** | 最多 4 个并发子 agent（`MAX_CONCURRENT_SUB_AGENT_RUNS`） |

### 4.4 POC-2 复用分析

**复用方式**: 直接复用 run 记录能力 + 扩展 outcome 维度

| POC-2 需求 | 现有能力 | 差距 | 解决方式 |
|-----------|---------|------|---------|
| 记录每次调用的 outcome | `agent_runs` 表有 status + error | 缺少 success/fail 细化、token 消耗、用户评分 | 扩展 `agent_runs` 加 `token_cost` / `user_rating` 列，或通过 `taskReport` JSON 字段 |
| 失败阈值触发 prompt 调优 | `run-service.finalizeRun` 中可检测 failure | 无自动触发 prompt 调优的钩子 | 在 `finalizeRun` 中添加 `checkMutateTrigger` 逻辑；或通过 EventBus 订阅 `run.end` 事件 |
| 关联 run → skill 使用 | `recordSkillUse` 在 AgentRunner 中调用 | 不直接关联到 run id | 新增 `skill_use_log` 表：`(run_id, skill_id, prompt_snapshot, outcome)` |

---

## 5. 证据交换

### 5.1 接口摘要 — `customer-validation-service.ts` (V9)

```typescript
// V9 客户验证入口：创建全项目快照
async function getCustomerValidationSnapshot(
  scope: CustomerValidationScope,
  input: CustomerValidationQuery
): Promise<CustomerValidationSnapshot>
```

### 5.2 核心类型

```typescript
interface CustomerValidationRecord {
  id, projectId, partnerId
  validationState: 'ready' | 'review_required' | 'blocked'
  partnerFeedbackStatus: string
  capabilityAdoptionSignal: 'adopted' | 'watch' | 'blocked'
  evidenceReviewStatus: 'traceable' | 'review_required' | 'blocked'
  exceptionState: CustomerValidationExceptionState  // 12 种异常类型
  costUsageStatus: 'aligned' | 'review_required' | 'blocked'
  renewalSignal: 'renew' | 'monitor' | 'block'
  networkOperationsStatus: 'healthy' | 'watch' | 'blocked'
  evidenceRef: string
  lineageRef: string
  traceChain: string[]
  summary: string
}
```

### 5.3 关键设计模式

| 模式 | V9 实现 | POC-2 借鉴 |
|------|---------|-----------|
| **Evidence Trace Chain** | `[partner:..., trust:..., evidence:..., lineage:..., execution:..., settlement:...]` | Prompt 调优也需要类似的 `[skill:v1, run:..., approval:..., skill:v2]` 变更链路 |
| **Exception State** | 12 种异常状态枚举 | Prompt 调优异常：`regression_detected` / `approval_rejected` / `approval_timeout` |
| **Multi-dimensional Status** | 5 维状态（validatation, evidence, cost, renewal, network） | Prompt 状态可以类似：`mutate_state: active/frozen`, `approval_state: pending/approved/rejected` |

### 5.4 POC-2 复用分析

**复用方式**: 参考设计模式，不直接复用代码

| POC-2 需求 | V9 可借鉴 | POC-2 实现 |
|-----------|----------|-----------|
| 证据链路追踪 | `traceChain` 模式 | 实现 `PromptVersionTraceChain`：`[skill:v1, run:id, feedback_id, approval_id, skill:v2]` |
| 多维状态聚合 | `CustomerValidationSnapshot` 聚合模式 | 实现 `PromptMutateStatus`：`{ mutateState, approvalState, regressionState, lastRunResult }` |
| 异常检测 | `buildReasons()` 规则引擎 | 实现 `detectPromptRegression(reasons)`：成功率下降 > X% / 用户评分下降 / token 成本上升 |

> **不直接复用原因**: V9 的 `customer-validation-service` 是面向**客户验证组合看板**的只读聚合查询服务，与 POC-2 的 **prompt 调优状态机**关注点不同。

---

## 6. Agent 配置

### 6.1 接口摘要 — `agent-service.ts`

```typescript
// ─── 创建 ───
async function createCustomAgent(args: CreateAgentArgs): Promise<AgentRow>
  // adapterName: 'custom' | 'claude-code' | 'codex'
  // adapterName='custom' 时，必填 modelProvider + modelId，校验 API key/baseUrl

// ─── 更新 ───
async function updateCustomAgent(agentId: string, patch: UpdateAgentPatch): Promise<AgentRow>
  // 部分更新 - 未传字段保持不动
  // SDK adapter 切换时自动清空 modelProvider/toolNames

// ─── 删除 ───
async function deleteCustomAgent(agentId: string): Promise<void>
  // 内置 agent (isBuiltin=true) 不可删除

// ─── 查询 ───
async function listAgentsOrdered(): Promise<AgentRow[]>
  // 内置在前，按 createdAt desc
```

### 6.2 DB Schema — `agents` 表

```sql
CREATE TABLE agents (
  id                     TEXT PRIMARY KEY,
  name                   TEXT NOT NULL,
  avatar                 TEXT,
  description            TEXT NOT NULL,
  capabilities           TEXT NOT NULL DEFAULT '[]',  -- JSON array
  system_prompt          TEXT NOT NULL,
  adapter_name           TEXT NOT NULL DEFAULT 'custom',  -- custom | claude-code | codex
  model_provider         TEXT,
  model_id               TEXT,
  api_key                TEXT,
  api_base_url           TEXT,
  tool_names             TEXT NOT NULL DEFAULT '[]',  -- JSON array
  workspace_path_allowlist TEXT NOT NULL DEFAULT '[]',
  mcp_server_ids         TEXT NOT NULL DEFAULT '[]',
  skill_ids              TEXT NOT NULL DEFAULT '[]',  -- JSON array
  is_builtin             INTEGER NOT NULL DEFAULT 0,
  is_orchestrator        INTEGER NOT NULL DEFAULT 0,
  supports_vision        INTEGER NOT NULL DEFAULT 0,
  created_at             INTEGER NOT NULL
);
```

### 6.3 关键设计点

| 特性 | 说明 |
|------|------|
| **system_prompt 独立列** | 直接可读写，无需 JSON 嵌套 |
| **skill_ids 关联** | JSON 数组字段指向 `agent_skills.id`，支持多技能 |
| **adapter 抽象** | 通过 `adapterName` 切换底层 LLM 调用，POC-2 无需关心 |
| **内置 Agent 保护** | `isBuiltin=true` 的 agent 不可删除 |

### 6.4 POC-2 复用分析

**复用方式**: 直接复用 `updateCustomAgent` 修改 `systemPrompt`

| POC-2 需求 | 现有能力 | 差距 | 解决方式 |
|-----------|---------|------|---------|
| 读取当前 system_prompt | `system_prompt` 列直接读取 | 无 | `db.query.agents.findFirst({ where: eq(id) })` |
| 写入调优后的 system_prompt | `updateCustomAgent({ systemPrompt })` | 无版本历史 | 调优通过 skill 版本实现（`upsertSkill`），非直接写 system_prompt |
| 关联 skill 到 agent | `skill_ids` JSON 字段 | 无 | `updateCustomAgent({ skillIds: [...] })` |

---

## 7. 复用决策表

| # | 组件 | 复用策略 | 决策理由 |
|---|------|---------|---------|
| 1 | **`skill-service.ts`** | ✅ **核心复用** + 扩展 | CRUD + 成功率追踪 + 审计 + 事务回滚 全部可用。需要增加 `skill_versions` 表实现版本化 |
| 2 | **`paac-approval-service.ts`** | ✅ **核心复用** | 审批生命周期 + 乐观锁 + 状态机 = 开箱即用。只需扩展 `request` JSON 结构 |
| 3 | **`paac-task-service.ts`** | ✅ **直接复用** | 子任务 DAG 管理可以用于 prompt 调优的「多候选并行评估」场景 |
| 4 | **`paac-event-service.ts`** | ✅ **直接复用** | 不可变事件日志 + outbox = prompt 调优的变更审计追踪 |
| 5 | **`agent-runner.ts`** | ✅ **直接复用** | 现有 agent 执行入口不改，EventBus 订阅 `run.end` 事件即可 |
| 6 | **`run-service.ts`** | ✅ **直接复用** | 完整的 run 生命周期管理，只需在 `finalizeRun` 插入调优钩子 |
| 7 | **`dispatch-run-evidence.ts`** | ✅ **直接复用** | 文件写入 / 命令执行证据记录 — prompt 调优的验证证据 |
| 8 | **`agent-service.ts`** | ✅ **直接复用** | `updateCustomAgent({ systemPrompt })` — 审批通过后直接更新 |
| 9 | **`feedback-service.ts`** | ✅ **直接复用** | 用户反馈采集 + 匿名指标 = prompt 调优的 outcome 来源之一 |
| 10 | **`customer-validation-service.ts`** | ⚠️ **参考设计模式** | 证据链路追踪 / 多维状态 / 异常检测 的设计模式值得借鉴，但代码不直接复用 |
| 11 | **`builtin-agent-skills.ts`** | ✅ **参考定义格式** | 内置 skill 定义格式可直接用于 POC-2 的 prompt 模板 |
| 12 | **`agent-runner-execution.ts`** | ⚠️ **部分复用** | `evaluateChildTaskResult` + `runRequiredCommands` 验证逻辑可复用；DAG 执行引擎本身不直接需要 |

---

## 8. 复用占比估算

### 按代码行估算

| 组件 | 总行数 | 可复用行数 | 复用率 | 说明 |
|------|-------|-----------|-------|------|
| `skill-service.ts` | 260 | 180 (69%) | 69% | CRUD + 匹配 + 记录全部复用；新增版本化约 80 行 |
| `paac-approval-service.ts` | 238 | 220 (92%) | 92% | 基本全部复用，仅扩展 request 结构 |
| `paac-task-service.ts` | 234 | 200 (85%) | 85% | 任务 DAG 管理复用；部分不直接相关 |
| `paac-event-service.ts` | 152 | 140 (92%) | 92% | 事件追加 + 查询 + outbox 全部复用 |
| `agent-runner.ts` | 769 | 50 (7%) | 7% | 主要是 orchestration 逻辑。只需 `AgentRunner.run` 入口 + EventBus 订阅 |
| `run-service.ts` | 420 | 380 (90%) | 90% | 全生命周期复用；插入 `checkMutateTrigger` 钩子约 30 行 |
| `agent-service.ts` | 218 | 200 (92%) | 92% | CRUD + 校验全部复用 |
| `dispatch-run-evidence.ts` | 48 | 48 (100%) | 100% | 全量复用 |
| `feedback-service.ts` | 233 | 200 (86%) | 86% | 反馈 + 指标复用；需要 run → feedback 关联 |
| `customer-validation-service.ts` | 646 | 50 (8%) | 8% | 设计模式参考，代码不直接复用 |
| **合计** | **3,218** | **1,668** | **52%** | |

### 按功能模块估算

| 模块 | POC-2 总工作量 | 可复用 | 新写 | 复用占比 |
|------|--------------|-------|------|---------|
| Prompt 版本化 | 中 | 中 | 低 | **70%** (`skill-service.ts` + 新 `skill_versions` 表) |
| 审批门禁 | 中 | 高 | 低 | **90%** (PAAC 全复用) |
| Run 结果记录 | 低 | 高 | 极低 | **95%** (run-service + agent_runs 表全复用) |
| 证据链路 | 中 | 低 | 中 | **30%** (参考 V9 设计模式，代码新写) |
| Agent 配置写入 | 极低 | 高 | 极低 | **100%** (agent-service.ts 直接复用) |

**整体复用率估算: ~50-60%**（代码行维度），**关键路径复用率 > 85%**（审批 + run 记录 + agent 配置）。

---

## 9. 依赖关系图

```
┌─────────────────────────────────────────────────────────────┐
│                    POC-2 新增代码                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │ prompt-tuner  │  │  approval-   │  │ regression-       │   │
│  │ service       │─▶│  gate-hook   │  │ detector          │   │
│  │ (Mutation     │  │ (自动审批门禁)│  │ (回归检测器)      │   │
│  │ 引擎)         │  │              │  │                   │   │
│  └──────┬───────┘  └──────┬───────┘  └────────┬─────────┘   │
└─────────┼────────────────┼───────────────────┼──────────────┘
          │                │                   │
          ▼                ▼                   ▼
┌─────────────────────────────────────────────────────────────┐
│                    现有复用层（V9）                            │
│                                                              │
│  ┌─────────────────┐   ┌──────────────────┐                  │
│  │ skill-service   │   │ paac-approval    │                  │
│  │  • upsertSkill   │   │  • create        │                  │
│  │  • recordSkillUse│   │  • resolve       │                  │
│  │  • matchSkills   │   │  • expire        │                  │
│  └────────┬────────┘   └────────┬─────────┘                  │
│           │                     │                            │
│           ▼                     ▼                            │
│  ┌─────────────────┐   ┌──────────────────┐                  │
│  │ run-service     │   │ agent-service    │                  │
│  │  • finalizeRun  │   │  • updateCustom   │                  │
│  │  • failRun      │   │  • createCustom   │                  │
│  │  • pauseRun     │   │                  │                  │
│  └─────────────────┘   └──────────────────┘                  │
│                                                              │
│  ┌─────────────────┐   ┌──────────────────┐                  │
│  │ feedback-service│   │ dispatch-run-     │                  │
│  │  • submitFeedback│   │ evidence          │                  │
│  │  • collectMetrics│   │  • recordRunCmd   │                  │
│  └─────────────────┘   └──────────────────┘                  │
│                                                              │
│  ┌─────────────────┐   ┌──────────────────┐                  │
│  │ paac-event      │   │ paac-task        │                  │
│  │  • appendEvent  │   │  • createTask    │                  │
│  │  • listEvents   │   │  • claimTask     │                  │
│  └─────────────────┘   └──────────────────┘                  │
└─────────────────────────────────────────────────────────────┘
```

---

## 10. 实施优先级

### Phase 1 — Run Outcome 采集（基石） ⭐ HIGH

| 任务 | 组件 | 工作量 | 说明 |
|------|------|-------|------|
| 1.1 扩展 agent_runs 表 | `run-service.ts` + schema | 小 | 加 `token_cost` / `user_rating` / `mutate_eligible` 列 |
| 1.2 插入 outcome 钩子 | `run-service.ts` `finalizeRun` | 小 | run 完成/失败时检查是否需要触发调优 |
| 1.3 关联 run → skill | 新 `skill_use_log` 表 | 小 | `(run_id, skill_id, prompt_snapshot, outcome)` |
| 1.4 EventBus 订阅 | `agent-runner.ts` → EventBus | 小 | 已有模式，订阅 `run.end` 事件 |

**交付**: 完整 run outcome 记录 + 触发调优的信号

### Phase 2 — Prompt 版本化 ⭐ HIGH

| 任务 | 组件 | 工作量 | 说明 |
|------|------|-------|------|
| 2.1 skill_versions 表 | `db/migrate-add-skill-versions.ts` | 小 | `(id, skill_id, version, content, description, parent_version_id, created_at)` |
| 2.2 扩展 skill-service | `skill-service.ts` | 中 | 新增 `createSkillVersion()`, `rollbackSkill()`, `listSkillVersions()` |
| 2.3 版本回滚 < 1s | `rollbackSkill()` | 小 | 直接 UPDATE skill.content + INSERT version = O(1) |
| 2.4 Per-version 成功率 | `recordSkillVersionUse()` | 小 | 在 `recordSkillUse` 基础上添加 version 参数 |

**交付**: Prompt 版本可追溯、可回滚

### Phase 3 — 审批门禁自动钩子 ⭐ HIGH

| 任务 | 组件 | 工作量 | 说明 |
|------|------|-------|------|
| 3.1 自动审批创建 | `paac-approval-service.ts` 包装 | 中 | prompt 变体提交时自动调用 `createProjectApproval` |
| 3.2 审批通过 → 应用 | 新 `approvePromptMutation()` | 小 | resolve → `upsertSkill` + `updateCustomAgent({ systemPrompt })` |
| 3.3 审批拒绝 → 记录 | 新 `rejectPromptMutation()` | 小 | resolve(REJECTED) → 记录到 skill_versions + 不更新 |
| 3.4 三档策略规则 | 新 `PromptMutationPolicy` | 中 | auto-approve / human-review / block，基于 riskLevel |

**交付**: 变体提交 → 审批门禁 → 自动应用/拒绝 的完整链路

### Phase 4 — 回归检测 & 安全机制 ⭐ MEDIUM

| 任务 | 组件 | 工作量 | 说明 |
|------|------|-------|------|
| 4.1 回归检测器 | 新 `regression-detector.ts` | 中 | 比较 mutation 前后 N 个 run 的 successRate + tokenCost + userRating |
| 4.2 自动 halt | 新 `mutate-fuse.ts` | 小 | 检测到回归 → 自动回滚 + 设置 mutate_lock flag |
| 4.3 变更链路追踪 | 新 `skill-mutation-trace.ts` | 中 | 类似 V9 traceChain: `[skill:v1, run:id, approval:id, skill:v2]` |

**交付**: 安全防护网 — 回归自动检测 + 回滚 + 锁定

### Phase 5 — 监控 & 可视化 ⭐ LOW

| 任务 | 组件 | 工作量 | 说明 |
|------|------|-------|------|
| 5.1 Mutation 历史 API | 新 API route | 小 | 查看所有 prompt 变体的历史 + 审批状态 + 成功率对比 |
| 5.2 Run → Mutation 关联 | UI 扩展 | 小 | 在 run 详情中显示触发了哪些调优 |

**交付**: 运维透明性

---

## 11. 风险与注意事项

### 11.1 技术风险

| # | 风险 | 影响 | 缓解措施 |
|---|------|------|---------|
| R1 | `skill-service.ts` 的 `upsertSkill` 覆盖 content — 无原生版本史 | 无法回滚到历史版本 | Phase 2 新增 `skill_versions` 表 |
| R2 | PAAC 审批绑定 `projectId` | POC-2 需要 skill-level 审批 | 复用 `projectApprovals` 表但扩展 `request` JSON，或新建轻量 `prompt_approvals` 表 |
| R3 | `agent_runs` 表缺少 token cost 列 | 无法精准衡量调优效果 | 扩展 `token_cost` 列；现有 `taskReport` JSON 字段也可临时承载 |
| R4 | 审批门禁添加 > 5 分钟到调优周期 | 用户等待过长 | 审批创建是毫秒级；等待人类审批是异步的，不阻塞 pipeline |
| R5 | Prompt 变体质量不可区分 | 调优无意义 | 必须做基线 run → mutation run 的 A/B 比较，只应用正向调优 |

### 11.2 设计注意事项

1. **不要直接修改 `system_prompt`** — POC-2 的调优应该通过 `skill_versions` 管理，`system_prompt` 只作为最终应用的目标。mutation 产物是 skill 版本，不是直接修改 agent 配置。
2. **审批门禁的自动化策略** — 建议三档：
   - **自动批准** (`riskLevel=LOW`)：成功率提升 > 5% 或 token 成本下降 > 10%
   - **人工审批** (`riskLevel=MEDIUM`)：变化不显著或首次 mutation
   - **自动拒绝** (`riskLevel=HIGH`)：成功率下降 > 3% 或 token 成本上升 > 20%
3. **EventBus 而非直接耦合** — 通过 EventBus 的 `run.end` 事件触发调优检查，而不是在 `finalizeRun` 中硬编码调优逻辑。这与 V9 的「事件驱动」模式一致。
4. **Mutation Lock** — 当回归检测触发回滚后，设置 `mutate_lock` 标志，阻止进一步的自动调优，直到人工确认。

### 11.3 与 V9 边界

| 边界 | 说明 |
|------|------|
| **不修改 V9 表结构** | 所有 POC-2 扩展通过新 migration 加表/列，不修改现有 V9 表 |
| **不修改 PAAC API** | 复用 PAAC 接口但通过 `request` JSON 扩展，不改变 PAAC 状态机 |
| **不引入新 DB 引擎** | 继续使用 SQLite/Postgres + Drizzle |
| **保留 V9 audit 链路** | 所有 prompt 变更操作走 `recordAuditEvent`，与 V9 审计一致 |
