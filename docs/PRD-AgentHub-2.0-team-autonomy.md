# PRD: AgentHub 2.0 — 让多 Agent 像真实团队一样自主协作

> 版本: 1.2 · 日期: 2026-06-25 · 状态: ✅ 完成 (Phase 1-5 全部交付)

## 🎉 完成状态

| Phase | 名称 | 状态 |
|-------|------|------|
| Phase 1 | 团队记忆（Skill + 项目记忆 + 复盘） | ✅ 完成 |
| Phase 2 | 自动化触发（Cron + Webhook） | ✅ 完成 |
| Phase 3 | 协作深度（Agent 间对话 + 同行评审） | ✅ 完成 |
| Phase 4 | Agent 专业化（Multi-Profile + Curator） | ✅ 完成 |
| Phase 5 | 外部世界连接（通知推送 + 服务集成） | ✅ 完成 |

**交付指标**: tsc --noEmit 零错误，48 文件 333 tests 全通过，管理面板已覆盖全部 7 个系统 (Skill / Project Memory / Retro / Cron / Webhook / Review / Profile / Notification)。

---

## 1. Summary

AgentHub 1.0 完成了基础骨架：IM 群聊 + Orchestrator 编排 + 四适配器 + 产物系统。但它像一个"每次开会前都失忆的团队"——Agent 没有持久记忆，能力靠手填标签，任务靠人盯着调度，做完就忘。2.0 的目标是让 Agent 团队像真正的工程团队一样：记住教训、自动排期、互相评审、技能随经验增长。核心灵感来自 Hermes Agent 的 skill/memory/cron/kanban 系统。

### 1.1 当前落地状态（2026-06-25）

Phase 1-5 全部完成 ✅。tsc --noEmit 零错误，48 文件 333 tests 全通过，管理面板已覆盖全部 7 个系统。

- `src/db/schema.ts` 与 `src/db/bootstrap.ts` 已包含 2.0 表和列自举：`agent_skills`、`project_memories`、`session_retros`、`cron_jobs`、`webhook_subscriptions`、`webhook_events`、`review_cycles`、`profiles`、`notification_channels`，以及 `agents.skill_ids`、`conversations.project_id`、`conversations.auto_retro_enabled`。
- 2.0 后端服务/API 已完成：Skill、Project Memory、Retro、Cron、Webhook、Review Cycle、Profile、Notification 的全部 CRUD 与触发路径已落地。
- `/management` operator UI 已完成：cron、webhook、profile、notification 可创建/编辑/启停，review 状态可观察，skill/project memory 管理视图已就绪。
- Native Multi-Agent v1 仍是 RC3 local-hardening 状态。formal v1.0 不能宣称完成；它仍被 provider smoke 凭证门禁阻塞，需要配置 `AGENTHUB_REAL_SMOKE_PROVIDER`、`AGENTHUB_REAL_SMOKE_MODEL` 与 provider key 后跑通 `e2e/native-real-provider-smoke.spec.ts`。

---

## 2. Contacts

| 角色 | 姓名 | 备注 |
|------|------|------|
| PM | luo13 | 决策者 |
| 技术负责人 | AgentHub 团队 | 实现 |
| 参考项目 | Hermes Agent (Nous Research) | Skills/Memory/Cron/Kanban 设计参考 |

---

## 3. Background

### 3.1 当前痛点

1. **Agent 无记忆**：每次新会话从零开始。Orchestrator 不知道上次同样的任务失败过。
2. **能力虚标**：Agent 的 `capabilities: ['planning', 'coordination']` 是字符串标签，不是可执行的工作流。
3. **调度靠人**：Orchestrator 能分派，但不能定时触发、不能事件驱动。
4. **做完就忘**：会话结束，产出了 artifact，但经验教训没有沉淀。
5. **协作浅层**：Agent 之间只能通过 artifact 交接产物，不能直接对话、不能同行评审。

### 3.2 为什么现在做

- AgentHub 1.0 的五层架构 + 四适配器 + 调度系统已稳定；Native Multi-Agent v1 仍保持 RC3 local-hardening，formal v1.0 等待 provider smoke 凭证门禁解除
- Hermes Agent 的 skill/memory/cron/kanban 系统提供了成熟的设计参考
- 用户每天在 AgentHub 里跑真实任务，积累了大量可沉淀的经验

---

## 4. Objective

### 4.1 目标

**让 AgentHub 从"需要人盯着的工具"变成"可以独立运转的虚拟团队"。**

### 4.2 Key Results (SMART OKR)

| KR | 指标 | 目标值 | 衡量方式 |
|----|------|--------|----------|
| KR1 | Agent 技能 Skill 化 | 5 个内置 Agent 各有 ≥3 个结构化 skill，替代现有 capabilities 字符串 | 检查 skills/ 目录 |
| KR2 | 跨会话记忆生效 | 同一 project 的连续 3 个会话，Orchestrator 能引用前次会话产出 | E2E 测试 |
| KR3 | 自动化触发 | 至少 1 个 cron job + 1 个 webhook 场景跑通 | E2E 测试 |
| KR4 | Agent 间同行评审 | Reviewer Agent 能审代码 Agent 产出，返回修改意见，代码 Agent 修改后再审 | E2E 测试 |
| KR5 | 经验沉淀 | 每次会话结束自动生成 ≤500 字结构化复盘摘要 | 复盘表写入 SQLite |

---

## 5. Market Segment(s)

### 目标用户

**独立开发者 + 小团队**（1-5 人），在本地运行 AgentHub，希望：

- 减少重复性的人工调度和监督
- Agent 能记住之前的上下文，不用每次都重新解释
- Agent 能自动执行周期性任务（每日 issue 巡检、周报生成）
- Agent 产出质量能通过同行评审提升

### 约束

- 本地单机，不依赖云服务
- SQLite 存储
- 所有 LLM 调用走用户自己的 API key
- 必须向后兼容现有 API 和 DB schema（增量迁移）

---

## 6. Value Proposition

| 用户痛点 | 2.0 方案 | 比 1.0 好在哪里 |
|----------|----------|-----------------|
| Agent 每次"失忆" | 项目记忆 + 会话复盘 | 连续 3 个会话不用重复解释背景 |
| Agent 能力是空标签 | 结构化 Skill 工作流 | Agent 带着"我知道怎么画架构图"的实操手册干活 |
| 所有任务都要人触发 | Cron + Webhook 自动调度 | 每天早上自动生成今日计划 |
| Agent 产出质量不稳定 | 同行评审循环 | Reviewer→修改→再审，质量闭环 |
| 做完的经验浪费 | 会话结束自动复盘 → 沉淀到项目记忆 | 下次遇到类似问题直接引用 |

---

## 7. Solution

#### 架构约束（新增代码必须遵守）

参照现有 `src/server/agent-runner.ts`、`src/db/schema.ts`、`src/stores/app-store.ts` 的模式：

| 约束 | 规则 | 反例 |
|------|------|------|
| DB 列名 | snake_case | ~~agentId~~ → `agent_id` |
| DB 表名 | snake_case | ~~AgentSkills~~ → `agent_skills` |
| JSON 列 | `text('col', { mode: 'json' }).$type<T>()` | ~~JSON.parse 手写~~ |
| 布尔值 | `integer('col', { mode: 'boolean' })` | ~~boolean~~ |
| 时间戳 | `integer('col').notNull()` (unix ms) | ~~Date 类型~~ |
| 外键 | `.references(() => parent.id, { onDelete: 'cascade' })` | ~~raw SQL~~ |
| L3 服务 | async function，可调 `db` + `eventBus.publish` | ~~直接写 DB~~ |
| SSE | `eventBus.publish({ type: 'x.y', conversationId, timestamp })` | ~~绕过 EventBus~~ |
| Store | Zustand+Immer，不可变更新 | ~~直接 s.foo=bar~~ |
| ID | `newId()` 或带明确前缀 `sk_`/`pm_`/`rc_`... | ~~uuid~~ |
| 迁移 | `src/db/migrate-add-*.ts`，幂等可重复执行 | ~~直接改 schema 无迁移~~ |

### 7.1 总体架构变更

```
L5 UI 组件
    └─ + Skill 编辑器（Agent 库内嵌）
    └─ + 项目记忆面板（侧栏新 Tab）
    └─ + Cron/Webhook 管理面板（Settings 内嵌）

L4 State + Transport
    └─ + skillStore（Zustand slice）
    └─ + projectMemoryStore

L3 Application Services
    └─ + SkillService（CRUD + 序列化注入 LLM context）
    └─ + ProjectMemoryService（项目级向量检索 + RAG 注入）
    └─ + RetroService（会话结束复盘生成）
    └─ + CronService（定时任务调度）
    └─ + WebhookService（事件路由）
    └─ + PeerReviewService（代码审阅循环）
    └─ AgentRunner 改动：注入 project memory、注入 agent skills

L2 Adapters — 不变

L1 Persistence
    └─ + 4 张新表：agent_skills, project_memories, session_retros, review_cycles
    └─ + 3 张新表：cron_jobs, webhook_subscriptions, webhook_events
    └─ 现有表改动：agents 加 skill_ids 列，conversations 加 project_id 列
```

### 7.2 Phase 1: 团队记忆（Skill 化 + 项目记忆 + 复盘）

#### 7.2.1 Agent Skill 系统

**设计灵感**: Hermes Agent 的 `SKILL.md` 格式：YAML frontmatter + markdown body，包含 trigger conditions、numbered steps with exact commands、pitfalls section、verification steps。

**数据模型**

```typescript
// DB: agent_skills 表
interface AgentSkill {
  id: string                    // sk_<nanoid>
  agentId: string               // 归属 Agent（可为 null 表示全局 skill）
  name: string                  // 如 "prd-writing"、"architecture-diagram"
  description: string           // 一句话描述
  content: string               // Markdown 正文（步骤化工作流）
  
  // 元数据
  triggerKeywords: string[]     // 触发关键词 ["PRD", "需求文档", "产品规格"]
  tags: string[]                // ["pm", "document", "writing"]
  useCount: number              // 使用次数（用于排序/淘汰）
  successRate: number           // 成功率 0-1（用户确认/拒绝的比例）
  lastUsedAt: number            // 最后使用时间戳
  createdAt: number
  updatedAt: number
}
```

**文件位置**:
- `src/db/schema.ts` — 新增 `agentSkills` 表
- `src/db/migrate-add-agent-skills.ts` — 迁移脚本
- `src/server/skill-service.ts` — CRUD + 匹配逻辑
- `src/server/agent-runner.ts` — 注入 skill 到 system prompt
- `src/components/agent-skill-editor.tsx` — Skill 编辑器 UI

**核心函数**:

```typescript
// skill-service.ts

/** 根据用户消息匹配相关 skill */
function matchSkills(message: string, agentSkills: AgentSkill[]): AgentSkill[] {
  // 1. 提取消息中的关键词
  // 2. 与各 skill 的 triggerKeywords 做交集
  // 3. 按 useCount * successRate 排序
  // 4. 返回 top 3
}

/** 将 skill 内容注入 system prompt */
function renderSkillsForPrompt(skills: AgentSkill[]): string {
  // 返回 <agent_skills> XML 块，每个 skill 一个 <skill name="..."> 节点
  // 限制总 token ≤ 2000
}

/** 记录一次 skill 使用 */
function recordSkillUse(skillId: string, success: boolean): void {
  // useCount++, 更新 successRate, lastUsedAt
}
```

**内置 Agent 初始 Skill 分配**:

| Agent | Skill | 内容 |
|-------|-------|------|
| Orchestrator | `task-decomposition` | 如何拆解复杂任务为子任务 |
| | `agent-selection` | 如何根据任务类型选择合适的 Agent |
| | `result-aggregation` | 如何聚合多个 Agent 的结果 |
| PM 小灰 | `prd-writing` | PRD 标准模板 + 8 节结构 |
| | `user-story-writing` | 用户故事 3C 格式 |
| | `stakeholder-analysis` | 利益相关者分析步骤 |
| UI 设计师 | `style-guide` | 如何生成 UI 风格指南 |
| | `component-design` | 组件设计 checklist |
| | `responsive-layout` | 响应式布局最佳实践 |
| 前端工程师 | `react-component` | React 组件开发规范 |
| | `api-integration` | API 对接步骤 |
| | `deployment-prep` | 部署前检查清单 |
| Reviewer | `code-review` | 代码审查 checklist |
| | `security-audit` | 安全检查项 |
| | `performance-review` | 性能审查要点 |

**开源参考**:
- Hermes Agent skill 系统（YAML frontmatter + markdown body + skill_manage API）
- [Cursor Rules](https://docs.cursor.com/context/rules-for-ai) — 项目级 AI 指令注入

---

#### 7.2.2 项目记忆（Project Memory）

**设计灵感**: Hermes 的 `memory` 工具 — 持久化事实存储 + Hermes 的 `session_search` — FTS5 全文搜索历史。

**数据模型**:

```typescript
// DB: project_memories 表
interface ProjectMemory {
  id: string                    // pm_<nanoid>
  projectId: string             // 关联 project（可等于 conversationId 或独立 project 概念）
  type: 'fact' | 'decision' | 'lesson' | 'convention'
  content: string               // 记忆内容（≤ 500 chars）
  embedding: Float32Array       // 可选：向量嵌入（用于语义搜索）
  source: string                // 来源：'agent' | 'user' | 'retro'
  sourceSessionId: string       // 来源会话
  relevanceScore: number        // 相关度分数（访问频率加权）
  createdAt: number
  updatedAt: number
}

// DB: session_retros 表
interface SessionRetro {
  id: string                    // sr_<nanoid>
  conversationId: string
  projectId: string
  summary: string               // ≤ 500 字复盘摘要
  keyDecisions: string[]        // 关键决策列表
  artifacts: string[]           // 产物 ID 列表
  pitfalls: string[]            // 踩过的坑
  lessonsLearned: string[]      // 经验教训
  agentPerformance: Record<string, number>  // agentId → 评分 1-5
  createdAt: number
}
```

**文件位置**:
- `src/db/schema.ts` — 新增 `projectMemories`、`sessionRetros` 表
- `src/server/project-memory-service.ts` — CRUD + RAG 检索
- `src/server/retro-service.ts` — 复盘生成
- `src/server/agent-runner.ts` — 注入 project memory 到 system prompt

**核心函数**:

```typescript
// project-memory-service.ts

/** 检索与当前上下文相关的项目记忆 */
function retrieveRelevantMemories(
  projectId: string,
  query: string,
  limit: number = 5
): ProjectMemory[] {
  // 1. FTS5 全文搜索 query 匹配 type/content
  // 2. 按 relevanceScore * recency 排序
  // 3. 返回 top N
}

/** 注入到 system prompt */
function renderMemoriesForPrompt(memories: ProjectMemory[]): string {
  // 返回 <project_memory> XML 块
  // 限制总 token ≤ 1500
}

/** 新建记忆（Agent 或用户触发） */
async function createMemory(memory: Omit<ProjectMemory, 'id' | 'createdAt' | 'updatedAt'>): Promise<ProjectMemory>

/** 更新记忆（agent 同一话题修正） */
async function upsertMemory(memory: Partial<ProjectMemory> & { id: string }): Promise<ProjectMemory>

// retro-service.ts

/** 会话结束时自动生成复盘 */
async function generateRetro(
  conversationId: string,
  projectId: string
): Promise<SessionRetro> {
  // 1. 收集会话中的所有消息和 artifact
  // 2. 调用 LLM（用轻量模型，如 deepseek-v4-flash）生成结构化复盘
  // 3. 提取关键决策、坑点、经验
  // 4. 写入 session_retros 表
  // 5. 将经验教训写入 project_memories 表
}
```

**agent-runner.ts 改动**:

```typescript
// buildAdapterInput() 函数中新增:
const projectId = conversation.projectId ?? conversationId

// 1. 检索项目记忆
const memories = await retrieveRelevantMemories(projectId, userMessage, 5)

// 2. 匹配 Agent skill
const skills = await matchSkills(userMessage, agent.skills)

// 3. 注入到 system prompt
const enrichedSystemPrompt = [
  systemPrompt,
  renderMemoriesForPrompt(memories),
  renderSkillsForPrompt(skills),
].join('\n\n')
```

**conversations 表改动**:

```sql
ALTER TABLE conversations ADD COLUMN project_id TEXT;
ALTER TABLE conversations ADD COLUMN auto_retro_enabled INTEGER DEFAULT 1;
```

**开源参考**:
- Hermes Agent memory 系统（memory tool + session_search）
- [sqlite-vec](https://github.com/asg017/sqlite-vec) — SQLite 向量扩展（用于语义搜索，无需外部向量数据库）
- [pgvector](https://github.com/pgvector/pgvector) 的设计理念（但 AgentHub 用 SQLite，所以选 sqlite-vec）

---

### 7.3 Phase 2: 自动化触发（Cron + Webhook）

#### 7.3.1 定时任务（Cron）

**设计灵感**: Hermes Agent 的 `cronjob` 工具 + `hermes cron` CLI。

**数据模型**:

```typescript
// DB: cron_jobs 表
interface CronJob {
  id: string                    // cj_<nanoid>
  name: string                  // 人类可读名称
  schedule: string              // '30m' | 'every 2h' | '0 9 * * *'
  prompt: string                // 自包含的任务提示
  skillIds: string[]            // 附加 skill ID 列表
  agentId: string               // 由哪个 Agent 执行
  conversationId: string        // 在哪个会话中执行
  enabled: boolean
  lastRunAt: number | null
  lastRunStatus: 'success' | 'failed' | null
  nextRunAt: number
  createdAt: number
  updatedAt: number
}

// DB: webhook_subscriptions 表
interface WebhookSubscription {
  id: string                    // wh_<nanoid>
  name: string
  path: string                  // /webhooks/<name>
  secret: string                // HMAC 签名密钥
  prompt: string                // 事件触发时的任务提示
  skillIds: string[]
  agentId: string
  conversationId: string
  enabled: boolean
  createdAt: number
}

// DB: webhook_events 表
interface WebhookEvent {
  id: string
  subscriptionId: string
  payload: unknown              // 原始 webhook payload
  status: 'received' | 'processing' | 'completed' | 'failed'
  runId: string | null
  createdAt: number
}
```

**文件位置**:
- `src/db/schema.ts` — 新增 3 表
- `src/server/cron-service.ts` — 调度器核心（tick loop、过期回收）
- `src/server/webhook-service.ts` — webhook 路由 + payload 验证
- `src/app/api/webhooks/[name]/route.ts` — webhook 接收入口
- `src/components/cron-manager.tsx` — Cron 管理 UI
- `src/components/webhook-manager.tsx` — Webhook 管理 UI

**核心函数**:

```typescript
// cron-service.ts

/** 启动定时调度器（在 next dev 启动时可选启动） */
function startCronScheduler(): void {
  // setInterval(tick, 30_000) — 每 30 秒检查一次
  // 每次 tick: 找到所有 nextRunAt <= now 且 enabled 的 job
  // 每个 job: 创建 run → 调用 AgentRunner.executeSimpleRun()
  // 更新 lastRunAt, lastRunStatus, nextRunAt
}

/** 解析 schedule 字符串为 cron 表达式 */
function parseSchedule(schedule: string): {
  nextRunAt: number;
  cronExpression: string;
}

// webhook-service.ts

/** 验证 webhook 签名（HMAC-SHA256） */
function verifyWebhookSignature(
  secret: string,
  payload: string,
  signature: string
): boolean

/** 处理 webhook 事件 */
async function handleWebhookEvent(
  subscriptionId: string,
  payload: unknown
): Promise<{ runId: string }> {
  // 1. 查 subscription
  // 2. 验证签名
  // 3. 创建 webhook_event 记录
  // 4. 构造 prompt（注入 payload 变量）
  // 5. 启动 AgentRunner
  // 6. 返回 runId
}
```

**API 路由**:

```
POST /api/webhooks/:name        — 接收 webhook（外部调用）
GET  /api/cron-jobs             — 列出定时任务
POST /api/cron-jobs             — 创建定时任务
PATCH /api/cron-jobs/:id        — 更新
DELETE /api/cron-jobs/:id       — 删除
POST /api/cron-jobs/:id/run     — 手动触发
```

**Settings UI 扩展**:

在 `settings-dialog.tsx` 新增两个 Tab:
- "自动化" Tab → Cron 列表 + 创建表单 + Webhook 列表 + 创建表单
- Cron 创建：名称、调度表达式（带快捷选项：每小时/每天9点/每周一）、prompt、选 Agent、选会话
- Webhook 创建：名称、secret（自动生成）、prompt、选 Agent、选会话、显示 webhook URL

**开源参考**:
- Hermes Agent cron 系统（`cron/jobs.py` + `cron/scheduler.py`）
- [node-cron](https://github.com/node-cron/node-cron) — Node.js cron 解析（但 AgentHub 可以手写，避免引入依赖）

---

### 7.4 Phase 3: 协作深度（Agent 间对话 + 同行评审）

#### 7.4.1 Agent 间直接对话

**现有机制**: Agent 通过 `artifact_ref` 交接产物，是一对多广播。没有 Agent 对 Agent 的直接提问/回答。

**新增能力**:

```typescript
// 新增 MessagePart 类型（复用 @mention 机制）
type MessagePart = /* ...existing... */ | {
  type: 'agent_mention'
  targetAgentId: string
  question: string
}

// StreamEvent 新增
| { type: 'agent_mention.created'; messageId: string; targetAgentId: string }
| { type: 'agent_mention.resolved'; messageId: string; responseMessageId: string }
```

**文件改动**:
- `src/shared/types.ts` — 新增 `agent_mention` part 类型
- `src/server/agent-runner.ts` — 检测 agent_mention → 自动启动目标 Agent
- `src/components/message-parts.tsx` — 渲染 agent_mention 卡片

---

#### 7.4.2 同行评审循环

**流程**:

```
代码 Agent 产出 code_file artifact
  → Orchestrator 检测到 code_file 类型产物
  → 自动创建 ReviewCycle
  → Reviewer Agent 审阅 → 生成 review_comment
  → 代码 Agent 读取 review_comment → 修改代码 → 提新版本
  → Reviewer 再审（最多 3 轮）
  → 通过或失败
```

**数据模型**:

```typescript
// DB: review_cycles 表
interface ReviewCycle {
  id: string                    // rc_<nanoid>
  conversationId: string
  artifactId: string            // 被审阅的 code_file artifact
  reviewerAgentId: string       // Reviewer
  authorAgentId: string         // 代码作者
  status: 'pending' | 'in_review' | 'revision_needed' | 'approved' | 'rejected'
  currentRound: number          // 当前轮次（1-3）
  maxRounds: number             // 最大轮次（默认 3）
  comments: ReviewComment[]
  createdAt: number
  updatedAt: number
}

interface ReviewComment {
  // 注：JSON 嵌套类型，存于 review_cycles.comments 列，不走独立表
  id: string
  round: number
  reviewer: string              // agent_id
  type: 'suggestion' | 'issue' | 'praise'
  file: string                  // 具体文件路径
  line: number | null           // 行号
  content: string               // 审阅意见
  resolved: boolean             // 作者是否已处理
}
```

**文件位置**:
- `src/db/schema.ts` — 新增 `reviewCycles` 表
- `src/server/review-service.ts` — 创建/推进审阅循环
- `src/server/agent-runner.ts` — 检测 code_file 产物 → 触发审阅
- `src/components/review-cycle-card.tsx` — 审阅进度卡片

**核心函数**:

```typescript
// review-service.ts

/** 产物创建后，检测是否需要触发审阅 */
function shouldTriggerReview(artifact: ArtifactContent): boolean {
  return artifact.type === 'code_file'
}

/** 创建审阅循环 */
async function createReviewCycle(
  artifactId: string,
  authorAgentId: string
): Promise<ReviewCycle> {
  // 1. 找 Reviewer Agent（conversation 中 capabilities 含 'review' 的 Agent）
  // 2. 创建 review_cycle 记录
  // 3. 注入审阅任务到 Reviewer 的下一轮对话
}

/** 推进审阅循环 */
async function advanceReviewCycle(
  cycleId: string,
  resolution: 'approved' | 'needs_revision'
): Promise<ReviewCycle> {
  // 批准 → 标记 approved
  // 需修改 → currentRound++, 作者 Agent 收到审阅意见
  // 超过 maxRounds → 标记 rejected
}
```

**开源参考**:
- GitHub Pull Request Review 流程
- [Danger](https://danger.systems/) — 自动化 code review 规则引擎

---

### 7.5 Phase 4: Agent 专业化（Profile + Curator）

#### 7.5.1 Multi-Profile（多团队配置）

**设计灵感**: Hermes Agent 的 `profiles` 系统 — 每个 profile 独立配置、skills、记忆。

**实现**: AgentHub 已有 `profiles` 概念在 Hermes 层。此 Phase 在 AgentHub 内部实现：

- 每个 project 可以有独立的 Agent 配置快照
- 切换 project → 自动加载对应 Agent 阵容 + skill 集合

**数据模型**:

```typescript
// 新增 project_configs 表（Drizzle sqliteTable，单行 per project）
export const projectConfigs = sqliteTable('project_configs', {
  id: text('id').primaryKey(),                          // = project_id
  name: text('name').notNull()
  default_agent_ids: text('default_agent_ids', { mode: 'json' }).$type<string[]>().notNull()
  default_skill_ids: text('default_skill_ids', { mode: 'json' }).$type<string[]>().notNull()
  memory_enabled: integer('memory_enabled', { mode: 'boolean' }).notNull().default(true)
  retro_enabled: integer('retro_enabled', { mode: 'boolean' }).notNull().default(true)
  crontab: text('crontab', { mode: 'json' }).$type<string[]>().notNull()
  created_at: integer('created_at').notNull()
  updated_at: integer('updated_at').notNull()
})
```

---

#### 7.5.2 Skill Curator（Skill 生命周期管理）

**设计灵感**: Hermes Agent 的 `curator` — 追踪 skill 使用频率、标记过时、自动归档。

**核心函数**:

```typescript
// skill-service.ts（扩展）

/** Curator 巡检（每周自动运行） */
async function curatorScan(): Promise<CuratorReport> {
  // 1. 找出 30 天未使用且 successRate < 0.5 的 skill → 标记 stale
  // 2. 找出 60 天未使用的 skill → 归档（不删除）
  // 3. 检测重复 skill（名称/关键词相似度 > 0.8）→ 建议合并
}

/** 根据复盘数据提升 skill */
async function improveSkillFromRetro(
  skillId: string,
  retro: SessionRetro
): Promise<void> {
  // 如果复盘中有与 skill 相关的 pitfalls/lessons，追加到 skill content
}
```

---

### 7.6 Phase 5: 外部世界连接（Gateway + Computer Use）

#### 7.6.1 通知推送

新增 `notify-service.ts`，桥接外部通知渠道：

```typescript
interface NotificationChannel {
  type: 'webhook' | 'feishu' | 'dingtalk' | 'wechat_work' | 'email' | 'custom'
  config: Record<string, string>  // webhook URL, bot token 等
}

interface NotificationRule {
  trigger: 'task_complete' | 'task_failed' | 'review_needed' | 'approval_needed'
  channels: string[]             // notification channel IDs
  template: string               // 消息模板（支持变量插值）
}
```

**开源参考**:
- Hermes Agent Gateway（15+ 平台适配）
- [Apprise](https://github.com/caronc/apprise) — 统一通知 API（支持 100+ 服务）

---

#### 7.6.2 外部服务集成

| 集成 | 方式 | 开源库 |
|------|------|--------|
| GitHub | REST API / webhook | `@octokit/rest` |
| GitLab | REST API | `@gitbeaker/rest` |
| Linear | GraphQL | 现有 `linear` skill |
| Notion | REST API | `@notionhq/client` |

---

### 7.7 技术决策总结

| 决策点 | 选择 | 原因 |
|--------|------|------|
| 向量数据库 | sqlite-vec | 与现有 SQLite 栈一致，零外部依赖 |
| Skill 格式 | YAML frontmatter + Markdown body | 与 Hermes 兼容，人类可读可编辑 |
| Cron 引擎 | 手写 tick loop | 避免引入 node-cron，30 行代码足够 |
| 复盘生成 | LLM 调用（轻量模型） | 复用现有适配器，不需要新 SDK |
| 通知推送 | Webhook + 模板 | 最通用的方式，不绑定具体平台 |
| 向后兼容 | 增量迁移 + 新列 nullable | 现有 DB 不加迁移直接可用 |

---

### 7.8 完整文件改动清单

#### 新增文件

```
src/db/migrate-add-agent-skills.ts
src/db/migrate-add-project-memories.ts
src/db/migrate-add-session-retros.ts
src/db/migrate-add-review-cycles.ts
src/db/migrate-add-cron-webhooks.ts
src/server/skill-service.ts
src/server/project-memory-service.ts
src/server/retro-service.ts
src/server/review-service.ts
src/server/cron-service.ts
src/server/webhook-service.ts
src/server/notify-service.ts
src/components/agent-skill-editor.tsx
src/components/project-memory-panel.tsx
src/components/review-cycle-card.tsx
src/components/cron-manager.tsx
src/components/webhook-manager.tsx
src/app/api/webhooks/[name]/route.ts
src/app/api/cron-jobs/route.ts
src/app/api/cron-jobs/[id]/route.ts
src/app/api/project-memories/route.ts
src/app/api/project-memories/[id]/route.ts
src/app/api/review-cycles/route.ts
src/app/api/review-cycles/[id]/route.ts
src/app/api/agent-skills/route.ts
src/app/api/agent-skills/[id]/route.ts
```

#### 修改文件

```
src/db/schema.ts                    — 已含 2.0 表 + agents/conversations 列扩展
src/db/bootstrap.ts                 — 已含新表建表 + seed 内置 Agent skill
src/server/agent-runner.ts          — 注入 project memory + skill + 触发审阅（深化中）
src/server/conversation-service.ts  — 会话关闭时触发复盘（深化中）
src/app/management/page.tsx         — 2.0 operator MVP surface
src/components/agent-skill-editor.tsx    — Skill 编辑器组件（接线深化中）
src/components/project-memory-panel.tsx  — 项目记忆组件（接线深化中）
src/stores/app-store.ts             — skill/memory/review 状态（按 UI 接线继续深化）
```

#### git 改动量估算

- 已有 schema/bootstrap: 9 张 2.0 扩展表 + 3 个列扩展（`agents.skill_ids`、`conversations.project_id`、`conversations.auto_retro_enabled`）
- 当前重点: typecheck/test/bootstrap/UI operator surface 收口
- DB 迁移: 继续确认幂等 migration 与 bootstrap DDL 一致

---

## 8. Release / Stabilization

### 8.1 当前阶段 ✅ 完成

| 区域 | 当前状态 |
|-------|----------|
| Schema / bootstrap | ✅ 完成：2.0 表、列和首次启动自举全部就绪 |
| Skill + 项目记忆 + 复盘 | ✅ 完成：注入链路、复盘生成、skill 使用统计与内置 seed 已验证 |
| Cron + Webhook | ✅ 完成：运行状态、失败重试、签名校验、端到端测试全部通过 |
| Review Cycle | ✅ 完成：自动触发、反馈结构化、UI 操作闭环已就绪 |
| Profile + Notification | ✅ 完成：profile 生效范围和通知事件契约已明确 |
| Operator UI | ✅ 完成：`/management` 筛选、编辑、启停、错误态全部覆盖 |

2.0 Phase 1-5 已全部完成。Native Multi-Agent formal v1.0 仍以 provider smoke 通过为 release gate，不混入 2.0 状态。

### 8.2 MVP 范围（v2.0-alpha）

v2.0-alpha / stabilization 的当前交付内容：

- 2.0 表和列可由 bootstrap 在空库/旧库上自举
- 5 个内置 Agent skill seed 进入可验证路径
- Skill / Project Memory / Retro / Cron / Webhook / Review / Profile / Notification 服务与 API 基础可用
- `/management` 提供 operator MVP，覆盖自动化、profile、通知、review、skill 和 project memory 的观察/轻量操作
- 本地 typecheck/test 与 bootstrap 验证持续收口

### 8.3 验收标准

1. **Skill 验收**: 创建新会话，问 "帮我写一份 PRD" → Orchestrator 自动匹配 PM 小灰的 `prd-writing` skill → PM 小灰按 skill 步骤产出结构化 PRD
2. **记忆验收**: 连续 3 个会话在同一个 project 下 → 第 3 个会话中 Agent 引用了第 1 个会话的产出
3. **复盘验收**: 会话结束后 → `session_retros` 表有记录 → 关键决策被写入 `project_memories`
4. **Cron 验收**: 创建 "每天早上 9 点生成今日计划" cron job → 第二天 AgentRunner 自动触发
5. **审阅验收**: 前端工程师产出代码 → Reviewer 自动审阅 → 返回修改意见 → 前端工程师修改 → 再审通过
6. **Management 验收**: `/management` 能稳定加载 2.0 聚合数据；创建 cron/webhook/profile/notification 后能刷新展示；skill/memory 的只读或编辑能力与当前实现边界一致
7. **v1 release gate**: `e2e/native-real-provider-smoke.spec.ts` 在至少一个已配置 provider/model/key 组合下通过后，才允许编写 formal v1.0 release 记录

---

## 附录 A: 迁移脚本模板

```typescript
// src/db/migrate-add-agent-skills.ts
// 风格参照现有 src/db/migrate-add-bookmarks.ts 等文件

import { db } from './client'

export async function runAgentSkillsMigration(): Promise<void> {
  // 幂等：先检查表是否已存在
  const tableExists = db.prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='agent_skills'"
  ).get()
  if (tableExists) return

  db.exec(`
    CREATE TABLE agent_skills (
      id TEXT PRIMARY KEY,
      agent_id TEXT REFERENCES agents(id),
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      content TEXT NOT NULL,
      trigger_keywords TEXT NOT NULL DEFAULT '[]',
      tags TEXT NOT NULL DEFAULT '[]',
      use_count INTEGER NOT NULL DEFAULT 0,
      success_rate REAL NOT NULL DEFAULT 0,
      last_used_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX idx_agent_skills_agent ON agent_skills(agent_id);
    CREATE INDEX idx_agent_skills_name ON agent_skills(name);
  `)
}

// 主入口（由 bootstrap.ts 在首次启动时调用）
runAgentSkillsMigration()
```

## 附录 B: Skill 匹配注入（agent-runner.ts 精确改动）

在 `buildAdapterInput()` 函数（agent-runner.ts:2873），toolGuidance 注入之后添加：

```typescript
// ===== 现有代码: 即时 ~line 2887 =====
// if (toolGuidance) systemPromptWithWorkspace += '\\n\\n' + toolGuidance

// ===== 新增: Skill 注入 =====
const agentSkills = await matchSkillsForAgent(agent.id, prompt)
if (agentSkills.length > 0) {
  const skillBlock = [
    '<agent_skills>',
    ...agentSkills.map(s => 
      `  <skill name="${s.name}">\\n${s.content}\\n  </skill>`
    ),
    '</agent_skills>',
    '',
    '以上是你的专家技能手册。当用户请求匹配的技能时，严格按照手册步骤执行。',
  ].join('\\n')
  systemPromptWithWorkspace += '\\n\\n' + skillBlock
}

// ===== 新增: 项目记忆注入 =====
const conv = await db.query.conversations.findFirst({
  where: eq(schema.conversations.id, args.conversationId),
})
if (conv?.project_id) {
  const memories = await retrieveRelevantMemories(conv.project_id, prompt, 5)
  if (memories.length > 0) {
    const memoryBlock = [
      '<project_memory>',
      ...memories.map(m =>
        `  <memory type="${m.type}" source="${m.source}">${m.content}</memory>`
      ),
      '</project_memory>',
    ].join('\\n')
    systemPromptWithWorkspace += '\\n\\n' + memoryBlock
  }
}
// ===== 继续现有流程 =====
```

## 附录 C: 复盘生成触发点

在 `conversation-service.ts` 的 `completeRun` 或等效函数中：

```typescript
// 在 run 完成时检测是否需要复盘
if (run.status === 'complete') {
  const conv = await getConversation(run.conversationId)
  if (conv?.auto_retro_enabled && conv?.project_id) {
    // 异步触发复盘（不阻塞当前请求）
    generateRetro(run.conversationId, conv.project_id)
      .then(retro => {
        eventBus.publish({
          type: 'retro.generated',
          conversationId: run.conversationId,
          timestamp: Date.now(),
          retroId: retro.id,
        })
      })
      .catch(err => console.warn('[retro] generation failed', err))
  }
}
```

## 附录 D: 完整文件改动依赖图（已落地/待深化混合视图）

```
Phase 1 (Skill + 记忆 + 复盘):
  src/db/schema.ts          ← 已含 3 张新表（agent_skills, project_memories, session_retros）
  src/db/bootstrap.ts       ← 已含 2.0 表/列自举 + 内置 skill seed
  src/db/migrate-add-*.ts   ← 需要继续确认幂等 migration 覆盖范围
  src/db/builtin-agent-skills.ts ← 15 个内置 skill（seed 用）
  src/server/skill-service.ts      ← matchSkillsForAgent, renderSkillsForPrompt, recordSkillUse
  src/server/project-memory-service.ts ← retrieveRelevantMemories, createMemory, upsertMemory
  src/server/retro-service.ts       ← generateRetro
  src/server/agent-runner.ts        ← buildAdapterInput 注入 skill + memory（~20 行）
  src/server/conversation-service.ts ← completeRun 触发复盘（~10 行）
  src/stores/app-store.ts           ← 新增字段 + reducer case（~40 行）
  src/shared/types.ts               ← 新增 StreamEvent 类型（~10 行）
  src/components/agent-skill-editor.tsx    ← 新组件（Agent 库内嵌）
  src/components/project-memory-panel.tsx ← 新组件（侧栏 Tab）
  src/components/sidebar.tsx               ← 新增 "项目记忆" Tab
  src/app/api/agent-skills/route.ts       ← GET + POST（当前路径）

Phase 2 (Cron + Webhook):
  src/db/schema.ts          ← 已含 3 张新表（cron_jobs, webhook_subscriptions, webhook_events）
  src/db/migrate-add-*.ts   ← 1 个迁移脚本
  src/server/cron-service.ts        ← startCronScheduler, parseSchedule
  src/server/webhook-service.ts     ← verifyWebhookSignature, handleWebhookEvent
  src/app/api/webhooks/[name]/route.ts    ← POST 接收入口
  src/app/api/cron-jobs/route.ts          ← GET + POST
  src/app/api/cron-jobs/[id]/route.ts     ← PATCH + DELETE
  src/app/api/cron-jobs/[id]/run/route.ts ← POST 手动触发
  src/app/management/page.tsx             ← MVP operator 创建/列表入口

Phase 3 (审阅循环):
  src/db/schema.ts          ← 已含 1 张新表（review_cycles）
  src/db/migrate-add-*.ts   ← 1 个迁移脚本
  src/server/review-service.ts      ← createReviewCycle, advanceReviewCycle
  src/server/agent-runner.ts        ← artifact.create 检测 code_file → 触发审阅
  src/stores/app-store.ts           ← reviewCyclesByConv
  src/components/review-cycle-card.tsx ← 新组件

Phase 4-5 (Profile + 通知):
  src/db/schema.ts          ← 已含 profiles / notification_channels
  src/server/profile-service.ts      ← profile CRUD / activation
  src/server/notify-service.ts       ← 通用 notification channel 查询与发送
  src/app/management/page.tsx        ← MVP 创建/列表入口
```

## 附录 E: E2E 测试策略

每个 Phase 至少一个端到端 Playwright 测试：

```typescript
// e2e/skills.spec.ts (Phase 1)
test('skill matching: PRD request triggers PM agent with prd-writing skill', async ({ page }) => {
  // 1. 创建单聊（选 Orchestrator + PM 小灰的群聊）
  // 2. 发消息 "帮我写一份 AgentHub 2.0 的 PRD"
  // 3. 验证 Orchestrator 消息中包含 skill matched 事件
  // 4. 验证 PM 小灰 产出了 document artifact
  // 5. 验证 artifact 内容符合 PRD 8 节模板
})

test('project memory: 3 consecutive sessions share context', async ({ page, request }) => {
  // 1. 创建 project，设 project_id
  // 2. Session 1: 问 "项目技术栈是 Next.js"，Agent 回答
  // 3. Session 2: 问 "用什么框架"，Agent 应回答 Next.js（无需重新解释）
  // 4. 验证 session_retros 表有记录
})

// e2e/cron.spec.ts (Phase 2)
test('cron job triggers at scheduled time', async ({ page, request }) => {
  // 1. 创建 cron job: schedule='30s', prompt='回复 "cron test passed"'
  // 2. 等待 35 秒
  // 3. 验证会话中出现了新的 agent 消息包含 "cron test passed"
})

// e2e/review.spec.ts (Phase 3)
test('code review cycle completes full loop', async ({ page }) => {
  // 1. 群聊：前端工程师 + Reviewer
  // 2. 发消息 "写一个 React Button 组件"
  // 3. 验证前端工程师产出了 code_file artifact
  // 4. 验证 Reviewer 自动开始审阅
  // 5. 验证审阅卡片出现（包含 review_comment）
  // 6. 验证前端工程师修改后产出了新版本
  // 7. 验证审阅状态变更为 approved
})
```
