# POC-2 技术方案：Self-Improving Agent (Prompt Auto-Tuning)

> **版本:** v0.1 (POC 设计阶段)
> **关联:** [V10 Pre-RFC](./v10-pre-rfc.md) Direction B · [POC Backlog](./v10-poc-backlog.md) POC-2
> **基线:** V9 GA tag `v9.0.0` · Agent Skills + PAAC + Evidence (shipped)
> **状态:** DRAFT

---

## 目录

1. [设计目标与范围](#1-设计目标与范围)
2. [关键设计决策](#2-关键设计决策)
3. [架构总览](#3-架构总览)
4. [组件交互流程](#4-组件交互流程)
5. [API 设计草案](#5-api-设计草案)
6. [数据流详解](#6-数据流详解)
7. [回滚与降级检测机制](#7-回滚与降级检测机制)
8. [风险识别](#8-风险识别)
9. [工作量估算](#9-工作量估算)
10. [验收标准映射](#10-验收标准映射)

---

## 1. 设计目标与范围

### 1.1 目标

验证 Agent 能基于运行结果反馈**自动调整自身系统提示词**，并通过**审批门禁**防止失控突变：

1. Agent 记录每次运行结果（成功/失败、token 成本、错误类型）作为反馈信号
2. 连续 N 次失败后自动触发改进建议（Prompt 变体）
3. 改进建议以 diff 格式呈现，暂存在审批门禁中 — 不自动应用
4. 人类（或策略）审批后，Prompt 更新，自动创建 skill 新版本
5. 回滚可在 < 1s 内恢复上一版本
6. 回归自动检测 — 发现质量下降时停止后续突变

### 1.2 范围

| 包含 | 不包含 |
|------|--------|
| Agent 级别 systemPrompt 自动调优 | 多个 Prompt 段落的并行 A/B 测试 |
| 基于失败模式分析的 Prompt 变体建议 | 完整的 RLHF / 强化学习循环 |
| PAAC 审批门禁复用（新增 PromptMutate 类型） | 审批流程本身的重构 |
| Skill 版本化（基于现有 agent_skills 表 + diff 存储） | Git 原生版本控制替换 |
| 回归检测（成功率趋势 + 关键指标监控） | 自动 revert（仅停止突变） |
| 手动回滚（< 1s 恢复） | 自动回滚策略 |
| V9 兼容性（非改进 Agent 行为不变） | V9 回移植 |

### 1.3 成功标准

| # | 标准 | 目标值 |
|---|------|--------|
| S1 | Agent 记录每次 run 结果（success/fail, token cost, error） | 每 run 必记 |
| S2 | 连续 N 次失败后 Agent 自动提议 prompt 变体 | N=3 (可配) |
| S3 | 提议的变体被 PAAC 审批门禁拦截 — 不自动应用 | 100% 拦截 |
| S4 | 审批通过后 prompt 更新 + 新 skill 版本创建 | < 5s |
| S5 | 回滚恢复上一 prompt 版本 | < 1s |
| S6 | 降级自动检测并停止后续突变 | 成功率下降 > 20% |
| S7 | V9 单实例全量测试通过 | 0 regression |

---

## 2. 关键设计决策

### D1 — 触发条件: 连续 N 次失败后自动触发改进建议

**决策: 滑动窗口失败计数，N=3 默认可配置**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **滑动窗口失败计数** (last N runs) | 简单、可预测、低资源 | 对冷启动不友好 | **选型** — 窗口大小 10，失败阈值 3 |
| 失败率趋势检测 (统计显著性) | 更精确、抗噪声 | 需要足够样本量，冷启动问题 | ❌ POC 过度设计 |
| LLM 判官分析 (每次失败后让 LLM 判断) | 上下文感知 | 昂贵、不确定、LLM 偏见 | ❌ 超出 POC 范围 |
| 手动标记 + 自动组合 | 灵活性高 | 依赖用户主动操作，不够自治 | ❌ 不符合自改进定义 |

**实现要点:**
- `RunOutcomeTracker` 维护 per-agent 滑动窗口（内存中，可选持久化到 DB）
- 窗口大小和失败阈值放在 Agent 配置的 `selfImprove` 段
- 失败定义: `agentRuns.status` 为 `'failed'` 或 `'aborted'`
- 达到阈值后触发 `SelfImprovementService.proposeMutation()`

**配置示例 (agent 扩展):**
```typescript
selfImprove: {
  enabled: false,            // 默认关闭，V9 兼容
  windowSize: 10,            // 滑动窗口大小
  failThreshold: 3,          // 连续失败次数触发
  cooldownMins: 60,          // 提议后冷却时间（防止反复提议）
  analysisStrategy: 'error_pattern'  // 可选: 'error_pattern' | 'token_efficiency' | 'combined'
}
```

### D2 — Prompt 差异管理: Diff 格式存储变体

**决策: Unified diff 格式存储 Prompt 变体，基于 `agent_skills.content`**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **Unified diff (类 Git 格式)** | 人类可读、机器可解析、轻量 | 大 prompt 时 diff 较长 | **选型** — POC 用 `diff` npm 包生成 |
| 完整 Prompt 快照 | 简单直接的存储 | 版本多时空间浪费、对比困难 | ❌ 存储膨胀 |
| JSON Patch (RFC 6902) | 标准化、可逆 | 人类不可读、与 PAAC diff review 不兼容 | ❌ 增加复杂度 |
| Git blob 存储 | 成熟的版本语义 | 依赖 git 进程、跨实例共享困难 | ❌ 超出 POC 范围 |

**实现要点:**
- Prompt 变体提案包含: `{ proposalId, agentId, description, diff, originalPrompt, proposedPrompt }`
- Diff 格式: Unified diff (`diff -u old new`)，使用 `diff` npm 包生成
- Skill 版本快照: 批准后创建新 `agent_skills` 行（见 D4）
- 审批门禁中展示 diff 内容，复用 PAAC `GitDiffReviewPanel` 组件

### D3 — 审批门禁: 复用 PAAC 阶段门禁

**决策: 复用 PAAC ProjectApproval 机制，新增 `PROMPT_MUTATION` 类型**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **复用 PAAC approvals** | 零新基础设施、已 UI 组件、已审计 | 需扩展 ProjectApproval 类型 | **选型** — 新增 `PROMPT_MUTATION` type |
| 新建 PromptApprovalService | 类型纯净无耦合 | 重复 UI、重复审计、维护负担 | ❌ 增加重复 |
| 纯自动审批 (无人类介入) | 最快迭代 | 无安全门禁、风险不可控 | ❌ POC-2 核心理念要求门禁 |

**实现要点:**
- 扩展 `projectApprovals` 表新增 `prompt_proposal_id` 字段
- 新的风险等级 `'prompt_mutation'` 映射到 `riskLevel: 'medium'`
- 审批通过后回调: `SelfImprovementService.applyMutation(proposalId)`
- 审批拒绝后: 记录原因，更新失败分析，可选择冷却后重新提议
- PAAC UI 复用: `GitDiffReviewPanel` 展示 prompt diff + 原因分析

### D4 — 回滚: Skill 版本化为 `agent_skills` 追加新行

**决策: 每次批准创建一个新的 agent_skills 行，回滚即切换 agent.skillIds 引用**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **追加新行 + 引用切换** | 回滚 = SQL UPDATE 一行 (< 1ms)、天然版本历史 | SKill 表行数线性增长 | **选型** — 适合 POC 规模 |
| 同一行 overwrite + 历史表 | 主表保持单行 | 需要额外的历史表、查询更复杂 | ❌ 增加复杂度 |
| Git blob 存储 | 完整版本语义、diff 原生 | 引入 git 进程依赖、跨实例问题 | ❌ 超出 POC |

**实现要点:**
- `agent_skills` 表已支持多个技能行 — 每次批准创建一个新的 skill row
- 新增字段: `parent_skill_id`（指向被替换的上个版本）、`version`（单调递增）
- Agent 的 `skillIds` 字段存储当前活跃的 skill ID 列表
- **回滚**: `UPDATE agents SET skill_ids = ?` 替换为新数组指向旧 skill
- 可选的快照清理: 保留最近 N 个版本，超出的归档或删除

**新增 schema 变更:**
```typescript
// 新增字段 (agent_skills 表)
parentSkillId: text('parent_skill_id'),   // 指向被替换的上一个版本
version: integer('version').notNull().default(1),  // 版本号
mutationReason: text('mutation_reason'),  // 突变原因（分析摘要）
proposalId: text('proposal_id'),          // 关联的审批提案 ID
isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true) // 是否活跃
```

### D5 — 降级检测: 基于滑动窗口的成功率趋势

**决策: 比较突变前后同等窗口大小的成功率，下降超过阈值则自动停止突变**

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **滑动窗口成功率趋势** | 简单、计算成本低、无需外部系统 | 窗口大小选择敏感 | **选型** — 前后各 10 runs 对比 |
| 统计假设检验 (Mann-Whitney U) | 统计严格 | 样本量要求大、实现复杂 | ❌ POC 过度设计 |
| LLM 评估输出质量 | 语义敏感 | 成本高、不一致、偏置 | ❌ 超出 POC |
| A/B 对照实验 | 最严格 | 需要并行部署、流量分配 | ❌ POC 范围外 |

**实现要点:**
- `RegressionDetector` 在每次 skill 突变后激活
- 检测公式: `successRateAfter = successCountAfter / windowSizeAfter`
- 条件: `successRateAfter < successRateBefore * threshold` (threshold=0.8 = 下降 20%)
- 触发后: 设置 `selfImprove.regressionDetected = true`，停止所有突变提议
- 人类手动重置 regression 状态后恢复提议能力
- 支持自动回滚的扩展点（但 POC 不实现自动回滚）

---

## 3. 架构总览

### 3.1 新增组件层

POC-2 在 V9 8 层架构中新增一个**自改进运行时层 (Self-Improvement Runtime Layer)**，嵌入在 Agent Runner 与 PAAC 之间：

```
┌──────────────────────────────────────────────────────────────────┐
│                      AgentHub Instance                            │
│                                                                  │
│  ┌─────────── V9 现有层 ─────────────────────────────────┐       │
│  │  L3  Service Layer                                     │       │
│  │    AgentRunner → AgentRegistry → Adapter → LLM         │       │
│  │         │                                               │       │
│  │    RunOutcomeTracker (新) ← 监听每 run 结束事件          │       │
│  │         │                                               │       │
│  │    FailureAnalyzer (新) — 分析连续失败模式               │       │
│  │         │                                               │       │
│  │    PromptMutator (新) — LLM生成 Prompt 变体 + diff      │       │
│  │         │                                               │       │
│  │    ┌──── PAAC 审批门禁 (复用) ───────────────────┐       │       │
│  │    │  ProjectApprovalService                     │       │       │
│  │    │  + GitDiffReviewPanel (UI)                  │       │       │
│  │    └────────────────────────────────────────────┘       │       │
│  │         │                                               │       │
│  │    MutationApplicator (新) — 审批通过后apply + 版本化   │       │
│  │         │                                               │       │
│  │    RegressionDetector (新) — 突变后监控质量             │       │
│  │         │                                               │       │
│  │    L2 Adapter Layer                                     │       │
│  └─────────────────────────────────────────────────────────┘       │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

### 3.2 核心组件

| 组件 | 路径 (草案) | 职责 |
|------|-------------|------|
| `SelfImprovementService` | `src/server/self-improve/service.ts` | 自改进主协调器：触发决策、编排流程 |
| `RunOutcomeTracker` | `src/server/self-improve/outcome-tracker.ts` | 监听 run.end 事件，维护滑动窗口失败计数 |
| `FailureAnalyzer` | `src/server/self-improve/failure-analyzer.ts` | 分析最近失败 run 的错误模式，输出分析摘要 |
| `PromptMutator` | `src/server/self-improve/prompt-mutator.ts` | 基于分析摘要，通过 LLM 生成 Prompt 变体 + diff |
| `MutationApplicator` | `src/server/self-improve/mutation-applicator.ts` | 审批通过后创建新版 skill、更新 agent 引用 |
| `RegressionDetector` | `src/server/self-improve/regression-detector.ts` | 突变后监控成功率趋势，检测降级 |
| `PromptProposalStore` | `src/server/self-improve/proposal-store.ts` | 存储 Prompt 提案（内存 + DB fallback） |

### 3.3 启动时序

```
System Startup
    │
    ├─ SelfImprovementService.start()
    │  ├─ init RunOutcomeTracker (订阅 eventBus)
    │  ├─ init RegressionDetector
    │  ├─ load per-agent config (selfImprove section)
    │  └─ load pending proposals from DB
    │
    ├─ AgentRunner 正常运作
    │
    └─ SelfImprovementService 在后台监听 run.end
```

---

## 4. 组件交互流程

### 4.1 完整改进流程 (时序)

```
AgentRunner                    SelfImprovementService              PAAC                    User/Human
    │                                  │                           │                       │
    │  run.start                       │                           │                       │
    ├─────────────────────────────────→│                           │                       │
    │                                  │                           │                       │
    │  run.end {status, usage, error}  │                           │                       │
    ├─────────────────────────────────→│                           │                       │
    │                                  │                           │                       │
    │                                  ├─ RunOutcomeTracker        │                       │
    │                                  │  .record(runId, status)   │                       │
    │                                  │                           │                       │
    │                                  │  ← 没达到失败阈值 → 继续等待                      │
    │                                  │                           │                       │
    │                                  ├─ (N 次失败后)             │                       │
    │                                  │  FailureAnalyzer          │                       │
    │                                  │  .analyze(failedRuns)     │                       │
    │                                  │  → 返回 {errorPatterns,   │                       │
    │                                  │      recommendation}      │                       │
    │                                  │                           │                       │
    │                                  ├─ PromptMutator            │                       │
    │                                  │  .mutate(agent, analysis) │                       │
    │                                  │  → 通过 LLM 生成新 prompt │                       │
    │                                  │  → 计算 unified diff      │                       │
    │                                  │                           │                       │
    │                                  ├─ 创建 proposal 暂存        │                       │
    │                                  │  (PromptProposalStore)    │                       │
    │                                  │                           │                       │
    │                                  ├─ PAAC 创建审批            │                       │
    │                                  │  createProjectApproval    │                       │
    │                                  │  (type: PROMPT_MUTATION)  │                       │
    │                                  │                           │                       │
    │                                  │                           ├─ UI 推送审批通知 ─────→│
    │                                  │                           │                       │
    │                                  │                           │←── 用户查看 diff ─────│
    │                                  │                           │                       │
    │                                  │                           │←── 审批通过/拒绝 ────│
    │                                  │                           │                       │
    │                                  │←── approval resolved ────│                       │
    │                                  │                           │                       │
    │                                  ├─ (如果批准)               │                       │
    │                                  │  MutationApplicator       │                       │
    │                                  │  .apply(proposal)         │                       │
    │                                  │  → 创建新版 agent_skills  │                       │
    │                                  │  → 更新 agent.skillIds   │                       │
    │                                  │  → 更新 agent.systemPrompt│                       │
    │                                  │                           │                       │
    │                                  ├─ RegressionDetector       │                       │
    │                                  │  .monitor(agentId)        │                       │
    │                                  │  (开始监控之后 N 次 run)   │                       │
    │                                  │                           │                       │
    │                                  │  (如果检测到降级)          │                       │
    │                                  │  → 标记 regression        │                       │
    │                                  │  → 停止后续提议            │                       │
    │                                  │                           │                       │
    │                                  │  (如果检测正常)            │                       │
    │                                  │  → 继续正常运作            │                       │
```

### 4.2 失败分析流程 (FailureAnalyzer 内部)

```
FailureAnalyzer.analyze(agentId, failedRuns[])
    │
    ├─ 聚合错误类型
    │   ├─ adapter_error    — LLM/Adapter 调用异常
    │   ├─ tool_exec_error  — 工具执行失败
    │   ├─ timeout_error    — 超时
    │   ├─ content_filter   — 内容过滤拦截
    │   └─ other            — 未知错误
    │
    ├─ 评估当前 prompt 可能的弱点
    │   ├─ 上下文长度不足? (token 使用接近上限)
    │   ├─ 工具描述不清晰? (工具调用频繁失败)
    │   ├─ 目标定义模糊? (任务方向偏离)
    │   └─ 约束条件缺失? (输出不符合格式要求)
    │
    ├─ 生成分析摘要 (JSON)
    │   {
    │     primaryIssue: "tool_exec_error",
    │     failingToolName: "fs_write",
    │     errorPatternSummary: "Agent repeatedly attempts to write to non-existent directory",
    │     suggestedFix: "Add directory check step before write operations",
    │     recommendedAction: "Update prompt with pre-write validation instructions"
    │   }
    │
    └─ 返回给 PromptMutator
```

### 4.3 Prompt 变异流程 (PromptMutator 内部)

```
PromptMutator.mutate(agent, analysis)
    │
    ├─ 构建 LLM prompt 用于生成变体
    │   {
    │     system: "You are an AI prompt engineer. Given an agent system prompt
    │              and a failure analysis, suggest a minimal improvement.",
    │     input: {
    │       currentPrompt: agent.systemPrompt,
    │       failureAnalysis: analysis,
    │       agentName: agent.name,
    │       agentDescription: agent.description,
    │       constraints: [
    │         "Preserve all existing capabilities",
    │         "Minimize changes — only modify what's broken",
    │         "Keep the same tone and style",
    │         "Max 20% of prompt length changed"
    │       ]
    │     }
    │   }
    │
    ├─ 调用 LLM → 返回改进版的 prompt
    │
    ├─ 计算 unified diff
    │   $ diff -u <originalPrompt> <proposedPrompt>
    │
    ├─ 验证 diff 合法性
    │   ├─ 不超过 20% 内容变更
    │   ├─ 语法检查 (无截断/占位符错误)
    │   └─ 语义一致性
    │
    └─ 返回 PromptProposal
        {
          proposalId,
          agentId,
          description: "Add missing directory validation before fs_write",
          originalPrompt,
          proposedPrompt,
          diff,
          analysis,
          confidence: 0.85,
          createdAt
        }
```

---

## 5. API 设计草案

### 5.1 新增数据库表/字段

**扩展 `agents` 表:**
```typescript
// 新增字段
selfImprove: text('self_improve', { mode: 'json' })
  .$type<SelfImproveConfig>()
  .notNull()
  .default(sql`'{"enabled":false,"windowSize":10,"failThreshold":3,"cooldownMins":60}'`)

regressionDetected: integer('regression_detected', { mode: 'boolean' })
  .notNull()
  .default(false)

activeSkillVersionId: text('active_skill_version_id')  // 当前活跃的 skill 版本 ID
```

**扩展 `agent_skills` 表:**
```typescript
// 新增字段
parentSkillId: text('parent_skill_id'),       // 指向被替换的上个版本
version: integer('version').notNull().default(1),       // 版本号
mutationReason: text('mutation_reason'),       // 突变原因
proposalId: text('proposal_id'),               // 关联的 PAAC 提案 ID
isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true)
```

**新增 `prompt_proposals` 表:**
```typescript
export const promptProposals = sqliteTable('prompt_proposals', {
  id: text('id').primaryKey(),
  agentId: text('agent_id').notNull().references(() => agents.id),
  skillId: text('skill_id'),                    // 被提案替换的 skill ID

  // Prompt 内容
  originalPrompt: text('original_prompt').notNull(),
  proposedPrompt: text('proposed_prompt').notNull(),
  diff: text('diff').notNull(),                 // unified diff

  // 分析
  failingRunIds: text('failing_run_ids', { mode: 'json' }).$type<string[]>().notNull(),
  failureAnalysis: text('failure_analysis', { mode: 'json' }).$type<FailureAnalysis>().notNull(),
  confidence: real('confidence').notNull(),

  // 审批状态
  approvalId: text('approval_id'),              // 关联的 PAAC approval ID
  status: text('status', {
    enum: ['pending', 'approved', 'rejected', 'applied', 'failed', 'cancelled']
  }).notNull().default('pending'),

  // 回滚信息
  appliedSkillId: text('applied_skill_id'),     // 批准后创建的 skill row ID
  rolledBackAt: integer('rolled_back_at'),

  createdAt: integer('created_at').notNull(),
  appliedAt: integer('applied_at'),
  rejectedAt: integer('rejected_at'),
  rejectedReason: text('rejected_reason'),
})
```

### 5.2 内部服务接口

```typescript
// SelfImprovementService — 主协调器
class SelfImprovementService {
  async start(): Promise<void>
  async stop(): Promise<void>
  getAgentStatus(agentId: string): AgentSelfImproveStatus

  // 手动触发提议 (调试/演示用)
  async triggerProposal(agentId: string): Promise<PromptProposal>

  // 回滚指定 skill 版本
  async rollbackSkill(agentId: string, version: number): Promise<void>

  // 重置 regression 状态
  async resetRegression(agentId: string): Promise<void>
}

// RunOutcomeTracker — 运行结果追踪
class RunOutcomeTracker {
  record(agentId: string, runId: string, status: string, error?: string): void
  getWindow(agentId: string): RunOutcome[]       // 当前滑动窗口
  getWindowStats(agentId: string): WindowStats    // 成功/失败统计
  shouldTriggerImprovement(agentId: string): boolean  // 是否达到阈值
  onTrigger(callback: (agentId: string) => void): void
}

// FailureAnalyzer — 失败分析
class FailureAnalyzer {
  analyze(agentId: string, runOutcomes: RunOutcome[]): Promise<FailureAnalysis>
  categorizeError(error: string): ErrorCategory
}

// PromptMutator — Prompt 变异
class PromptMutator {
  mutate(agent: AgentRow, analysis: FailureAnalysis): Promise<PromptProposal>
  computeDiff(original: string, proposed: string): string
  validateProposal(proposal: PromptProposal): ValidationResult
}

// MutationApplicator — 提案应用
class MutationApplicator {
  apply(proposal: PromptProposal): Promise<AppliedMutation>
  rollback(agentId: string, targetVersion: number): Promise<void>
  createSkillVersion(agent: AgentRow, newPrompt: string): Promise<string>
}

// RegressionDetector — 降级检测
class RegressionDetector {
  monitor(agentId: string): void               // 开始监控
  stopMonitor(agentId: string): void
  check(agentId: string): RegressionResult     // 检测是否降级
  onRegression(callback: (agentId: string, result: RegressionResult) => void): void
}

// PromptProposalStore — 提案存储
class PromptProposalStore {
  save(proposal: PromptProposal): Promise<void>
  get(id: string): Promise<PromptProposal | null>
  listByAgent(agentId: string): Promise<PromptProposal[]>
  updateStatus(id: string, status: string): Promise<void>
}
```

### 5.3 内部类型定义

```typescript
interface SelfImproveConfig {
  enabled: boolean
  windowSize: number
  failThreshold: number
  cooldownMins: number
  analysisStrategy: 'error_pattern' | 'token_efficiency' | 'combined'
}

interface RunOutcome {
  runId: string
  status: 'complete' | 'failed' | 'aborted' | 'cancelled'
  error?: string
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number }
  startedAt: number
  finishedAt?: number
}

interface WindowStats {
  totalRuns: number
  successCount: number
  failCount: number
  successRate: number
  consecutiveFails: number
  primaryErrorType?: string
}

interface FailureAnalysis {
  primaryIssue: string
  failingToolName?: string
  errorPatternSummary: string
  suggestedFix: string
  recommendedAction: string
  errorCategories: Array<{ type: string; count: number }>
  failingRunIds: string[]
}

interface PromptProposal {
  id: string
  agentId: string
  skillId?: string
  originalPrompt: string
  proposedPrompt: string
  diff: string
  description: string
  confidence: number
  failureAnalysis: FailureAnalysis
  failingRunIds: string[]
  approvalId?: string
  status: 'pending' | 'approved' | 'rejected' | 'applied' | 'failed' | 'cancelled'
  createdAt: number
  appliedAt?: number
}

interface AppliedMutation {
  proposalId: string
  approvalId: string
  newSkillId: string
  oldSkillId: string
  version: number
  appliedAt: number
}

interface RegressionResult {
  agentId: string
  affected: boolean
  beforeRate: number
  afterRate: number
  threshold: number
  runCountAfter: number
}
```

### 5.4 REST API 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| `GET` | `/api/v10/self-improve/status` | 全局状态概览 |
| `GET` | `/api/v10/self-improve/agents/:agentId` | 指定 Agent 自改进状态 |
| `POST` | `/api/v10/self-improve/agents/:agentId/trigger` | 手动触发提议 (调试) |
| `GET` | `/api/v10/self-improve/agents/:agentId/proposals` | 提案列表 |
| `GET` | `/api/v10/self-improve/proposals/:proposalId` | 提案详情 (含 diff) |
| `POST` | `/api/v10/self-improve/agents/:agentId/rollback` | 回滚到指定版本 |
| `POST` | `/api/v10/self-improve/agents/:agentId/reset-regression` | 重置 regression 标志 |
| `GET` | `/api/v10/self-improve/agents/:agentId/history` | 版本历史 |

### 5.5 配置 (`config/self-improve.yaml`)

```yaml
selfImprove:
  enabled: true                    # 全局开关
  defaultConfig:
    windowSize: 10
    failThreshold: 3
    cooldownMins: 60
    analysisStrategy: "error_pattern"

  mutation:
    maxDiffRatio: 0.2              # Diff 最多修改 20% 内容
    generateModel: "self-improve"  # 使用专门的自改进 LLM model
    generateTimeoutMs: 30000
    maxProposalsPerDay: 5          # 每日最大建议数 (per agent)

  regression:
    windowSize: 10
    threshold: 0.8                 # 成功率下降超过 20% 触发
    minRunsAfter: 5                # 至少 5 次 run 后才开始评估

  rollback:
    maxHistoryVersions: 10         # 保留最近 10 个版本
    autoCleanupEnabled: false      # 默认不自动清理
```

---

## 6. 数据流详解

### 6.1 Run Outcome 记录流

```
AgentRunner.run() 完成
    │
    ├─ 调用 finalizeRun() / failRun()
    │
    ├─ AgentRunner 发布 run.end 事件
    │   eventBus.publish({
    │     type: 'run.end',
    │     runId, agentId, status, error,
    │     usage: { promptTokens, completionTokens, totalTokens }
    │   })
    │
    ├─ RunOutcomeTracker (订阅 eventBus)
    │   │
    │   ├─ 解析事件 → RunOutcome 结构
    │   ├─ 放入 per-agent 滑动窗口 (RingBuffer)
    │   ├─ 更新 AgentSkillsRow.useCount / successRate
    │   │
    │   └─ checkThreshold(agentId)
    │       ├─ consecutiveFails >= failThreshold?
    │       │   ├─ Yes → 触发 SelfImprovementService
    │       │   └─ No  → 继续等待
    │       └─ 在冷却期内? → 跳过
    │
    └─ DB 持久化 (可选)
        agentRuns.usage 和 agentRuns.status 已持久化
        RunOutcomeTracker 可用 SQL 重建窗口
```

### 6.2 Prompt 变异 & 审批流 (详细数据)

```
┌─ Phase 1: 分析 ──────────────────────────────────────────────┐
│                                                                │
│  FailureAnalyzer.analyze(agentId, failedRuns)                  │
│    Input:  RunOutcome[] (最近失败的 runs)                       │
│    Output: FailureAnalysis {                                   │
│      primaryIssue: "tool_exec_error",                          │
│      failingToolName: "fs_write",                              │
│      errorPatternSummary: "Agent fails to validate directory  │
│        existence before writing files. 5/5 attempts hit       │
│        ENOENT in non-existent path.",                          │
│      suggestedFix: "Add directory existence check and auto-   │
│        create step before any fs_write call",                 │
│      recommendedAction: "Enhance prompt with file operation   │
│        preconditions"                                          │
│    }                                                           │
│                                                                │
├─ Phase 2: 变异 ───────────────────────────────────────────────┤
│                                                                │
│  PromptMutator.mutate(agent, analysis)                         │
│    Input:  agent.systemPrompt + analysis                       │
│    Process: 调用 LLM 生成改进版 prompt                         │
│    Output: PromptProposal {                                    │
│      id: "proposal_xxx",                                      │
│      diff: "@@ -123,15 +124,18 @@\n ..." (unified diff),      │
│      confidence: 0.85,                                        │
│      description: "Add directory validation before fs_write"  │
│    }                                                           │
│                                                                │
├─ Phase 3: 审批 ───────────────────────────────────────────────┤
│                                                                │
│  PAAC ProjectApprovalService                                   │
│    createProjectApproval({                                     │
│      type: "PROMPT_MUTATION",                                 │
│      riskLevel: "medium",                                     │
│      request: { proposalId, agentId, diffPreview, analysis }  │
│    })                                                          │
│    → status: PENDING_APPROVAL                                  │
│    → UI: GitDiffReviewPanel 展示 diff                          │
│    → 用户审批/拒绝                                              │
│    → resolve: { status: APPROVED/REJECTED, reason }           │
│                                                                │
├─ Phase 4: 应用 ───────────────────────────────────────────────┤
│                                                                │
│  MutationApplicator.apply(proposal)                            │
│    1. 创建新 agent_skills 行:                                  │
│       { content: proposedPrompt, version: parent.version+1,   │
│         parentSkillId: parent.id, proposalId: proposal.id }    │
│    2. 更新 agent:                                             │
│       agent.skillIds → 替换旧 skill ID 为新 skill ID          │
│       agent.systemPrompt → 更新为新 prompt                    │
│    3. 更新 proposal 状态: status=applied                       │
│    4. 注册 RegressionDetector 开始监控                         │
│                                                                │
├─ Phase 5: 验证 ───────────────────────────────────────────────┤
│                                                                │
│  RegressionDetector.monitor(agentId)                           │
│    等待 agent 完成 minRunsAfter(5) 次新的 run                  │
│    比较 successRateAfter vs successRateBefore * threshold      │
│    if 降级:                                                    │
│      agent.regressionDetected = true                           │
│      停止所有后续提议                                          │
│      通知用户 (UI badge + event)                               │
│    if 正常:                                                    │
│      agent.regressionDetected = false                          │
│      继续正常运作                                              │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

### 6.3 回滚数据流

```
用户或 API 触发回滚:
POST /api/v10/self-improve/agents/:agentId/rollback
    Body: { targetVersion: 2 }

RollbackApplicator.rollback(agentId, targetVersion)
    │
    ├─ 查询 agent_skills 表
    │   SELECT * FROM agent_skills
    │   WHERE agent_id = ? AND version = ?
    │
    ├─ 验证目标版本存在且未被删除
    │
    ├─ 更新 agent:
    │   UPDATE agents
    │   SET
    │     system_prompt = targetSkill.content,
    │     skill_ids = JSON_SET(skill_ids, targetSkill.id, ...),
    │     active_skill_version_id = targetSkill.id
    │   WHERE id = ?
    │
    ├─ 记录回滚事件 (proposal.rolledBackAt = now)
    │
    └─ 返回 200 + { newActiveVersion: targetSkill.version }
```

---

## 7. 回滚与降级检测机制

### 7.1 回滚机制

**回滚后段: 引用切换 (SQL UPDATE on `agents.systemPrompt`)**

- **复杂度**: O(1) — 单行 UPDATE，即使有 1000 个 skill 版本也不影响性能
- **速度**: < 1ms（已验证 V9 SQLite 性能）
- **安全**: 回滚不会删除任何数据，只是切换引用 — 随时可以再回滚到其他版本
- **历史保留**: 每次突变都保留为 agent_skills 的独立行，永不丢失

**版本管理策略:**
```
agent_skills 表 (per-agent):
┌──────────┬─────────┬───────────────┬──────────┐
│ id       │ version │ content       │ parent   │
├──────────┼─────────┼───────────────┼──────────┤
│ sk_001   │ 1       │ "You are..."  │ NULL     │ ← 原始 prompt
│ sk_002   │ 2       │ "You are..."  │ sk_001   │ ← 第一次突变
│ sk_003   │ 3       │ "You are..."  │ sk_002   │ ← 第二次突变 (当前活跃)
│ sk_004   │ 4       │ "You are..."  │ sk_003   │ ← 待审批的提案
└──────────┴─────────┴───────────────┴──────────┘

agents 表:
┌──────────┬──────────────────┬───────────────────┐
│ id       │ systemPrompt     │ activeSkillVerId  │
├──────────┼──────────────────┼───────────────────┤
│ ag_001   │ sk_003 的内容    │ sk_003            │ ← 引用跳转即可回滚
└──────────┴──────────────────┴───────────────────┘
```

### 7.2 降级检测机制

**检测算法:**

```
每次 run 完成后：
  1. RegressionDetector 检查 agent.regressionDetected 是否为 true
     - 如果是 → 跳过（已停止突变）
     
  2. 获取当前活跃的 skill 版本 (activeSkillVersionId)
     - 若无历史版本（version === 1）→ 跳过
     
  3. 计算 baseline 成功率:
     - 使用当前版本之前的 N 次 run (N = config.windowSize)
     - successRateBefore = successCount / N
     
  4. 计算当前成功率:
     - 使用突变后的 minRunsAfter 次 run
     - successRateAfter = successCount / minRunsAfter
     
  5. 判断:
     if minRunsAfter < config.minRunsAfter (5):
       → 等待，样本不足
     elif successRateAfter < successRateBefore * threshold (0.8):
       → 降级! 设置 regressionDetected = true
     else:
       → 正常，继续监控
```

**降级触发后的行为:**
- 设置 `agents.regression_detected = true`
- `SelfImprovementService` 检查此标志，跳过所有新的提议触发
- UI 显示 regression 警告 badge
- 用户通过 API/UI 重置后恢复

**重置回归:**
```
POST /api/v10/self-improve/agents/:agentId/reset-regression
→ UPDATE agents SET regression_detected = false WHERE id = ?
→ SelfImprovementService 恢复提议能力
```

---

## 8. 风险识别

### 8.1 已知风险

| # | 风险 | 级别 | 缓解措施 |
|---|------|------|---------|
| R1 | **LLM 生成 Prompt 变体质量不可控** — 生成的变体可能不如原始 prompt | 🔴 **高** | 审批门禁是强制性的，不自动应用。RegressionDetector 提供第二道防线 |
| R2 | **Diff 不准确** — LLM 生成的 prompt 变化可能超出预期范围 | 🟠 **中** | PromptMutator.validateProposal() 检查 maxDiffRatio（≤20%） |
| R3 | **Agent 行为在突变后变得不确定** — 同一输入产生不同输出 | 🔴 **高** | RegressionDetector 比较成功率而非具体输出；POC 失败条件明确要求可确定性 |
| R4 | **审批门禁延长改进周期** — 人类审批可能 > 5 分钟 | 🟠 **中** | POC 失败条件明确定义 > 5 分钟即失败；可考虑策略级自动审批（低风险变更） |
| R5 | **滑动窗口参数敏感** — 窗口太小导致误触发，太大导致响应慢 | 🟡 **低** | 默认值经过启发式确定 (10/3)，完全可配置 |
| R6 | **冷启动问题** — 新 agent 没有足够 run 数据触发改进 | 🟡 **低** | 这是预期的 — Agent 需要至少 windowSize 次 run 才能触发。手动触发 API 可用于调试 |
| R7 | **回滚仅切换引用** — 旧版本的 agent_skills 行不会被删除，但如果数据库被重置，版本历史丢失 | 🟡 **低** | POC 不考虑数据库备份恢复场景。可考虑 CQRS 事件溯源扩展 |
| R8 | **V9 兼容性风险** — 自改进逻辑可能干扰 V9 正常 run 流程 | 🟠 **中** | 默认 `enabled: false`，不修改 AgentRunner 核心逻辑，仅监听事件 |
| R9 | **Prompt 膨胀** — 多次迭代后 prompt 越来越长 | 🟠 **中** | PromptMutator 约束 maxDiffRatio (20%)；可扩展 prompt 压缩步骤 |
| R10 | **多 Agent 并发触发** — 多个 agent 同时达到失败阈值 | 🟡 **低** | 提议生成是串行的（per-agent），全局限制 maxProposalsPerDay |

### 8.2 失败条件

| # | 条件 | 评估方式 |
|---|------|---------|
| F1 | 审批门禁增加 > 5 分钟到改进周期 | 从触发提议 → 审批完成的时间测量 |
| F2 | Prompt 变体质量与随机无异 | 随机基准测试 — 随机修改 prompt 与 LLM 生成的变体对比成功率 |
| F3 | 回滚不可靠 | 回滚后 systemPrompt 与预期版本不一致 |
| F4 | Agent 行为在相同输入下非确定性 | 同一 prompt/input 执行 3 次，输出不一致 |

### 8.3 设计约束

1. **V9 完全向后兼容** — 默认 `enabled: false`，不修改现有 AgentRunner 核心逻辑
2. **事件驱动** — 通过 eventBus 订阅 run.end 事件，无侵入式 Hook
3. **审批门禁不可跳过** — 所有 Prompt 变体必须经过 PAAC 审批
4. **回归检测必须可配置** — threshold 和 windowSize 均可调
5. **零新外部依赖** — 仅使用已有的 diff npm 包和 LLM 调用

---

## 9. 工作量估算

### 9.1 按任务分解

| # | 任务 | 组件 | 估算 (人天) | 风险 |
|---|------|------|------------|------|
| T1 | **RunOutcomeTracker** — 滑动窗口 + 触发逻辑 | `outcome-tracker.ts` | 1.5 | 低 |
| T2 | **FailureAnalyzer** — 失败模式分析 | `failure-analyzer.ts` | 2 | 🟠 分析维度需要迭代 |
| T3 | **PromptMutator** — LLM 生成变体 + diff | `prompt-mutator.ts` | 3 | 🔴 LLM 输出质量不稳定 |
| T4 | **MutationApplicator** — 审批后 apply + 版本化 | `mutation-applicator.ts` | 1.5 | 低 |
| T5 | **RegressionDetector** — 降级检测 | `regression-detector.ts` | 1.5 | 🟡 阈值调优 |
| T6 | **PromptProposalStore** — 提案存储 + DB schema | `proposal-store.ts` + schema 变更 | 1 | 低 |
| T7 | **SelfImprovementService** — 主协调器 | `service.ts` | 2 | 🟠 编排复杂度 |
| T8 | **PAAC 审批扩展** — PROMPT_MUTATION 类型 + callback | `paac-approval-service.ts` 扩展 | 1 | 低 |
| T9 | **API 端点** — REST 接口 | `api/v10/self-improve/` | 1.5 | 低 |
| T10 | **UI 组件** — 状态面板 + 审批 diff 展示 | 前端组件 | 3 | 🟡 复用 GitDiffReviewPanel |
| T11 | **E2E 测试** — 完整流程测试 | 测试 | 2 | 🟠 依赖 LLM 输出 |
| T12 | **V9 回归测试** — 确保现有功能无退化 | 测试 | 1 | 低 |
| — | **总估算** | | **20.5 人天** | ~3 sprints |

### 9.2 实施顺序建议

```
Phase 1 ── 基础框架 (5 人天)
  T6 (DB schema) → T1 (RunOutcomeTracker) → T7 (Service skeleton)

Phase 2 ── 分析 & 变异 (5 人天)
  T2 (FailureAnalyzer) → T3 (PromptMutator)

Phase 3 ── 审批 & 应用 (4 人天)
  T8 (PAAC 扩展) → T4 (MutationApplicator) → T9 (API)

Phase 4 ── 检测 & 验证 (4.5 人天)
  T5 (RegressionDetector) → T10 (UI) → T11 (E2E) → T12 (Regression)

Buffer: 2 人天 (LLM 输出质量迭代、阈值调试)
```

### 9.3 关键依赖

| 依赖 | 状态 | 说明 |
|------|------|------|
| V9 `agent_skills` 表 | ✅ 已发货 | 存储 skill 内容，已有 useCount/successRate |
| V9 `agent_runs` 表 | ✅ 已发货 | 存储 run status/usage，用作结果记录 |
| V9 PAAC `project_approvals` 服务 | ✅ 已发货 | 复用审批流程 |
| V9 `eventBus` | ✅ 已发货 | 订阅 run.end 事件 |
| V9 PAAC `GitDiffReviewPanel` (UI) | ✅ 已发货 | 复用 diff 展示 |
| LLM (用于生成 prompt 变体) | ✅ 已存在 | 复用 Custom/Claude Code adapter |
| `diff` npm 包 | 🔧 需安装 | 生成 unified diff，轻量无额外依赖 |

---

## 10. 验收标准映射

| POC Backlog 标准 | 设计覆盖 | 验证方式 |
|------------------|---------|---------|
| S1: Agent 记录每次 run 结果 | §6.1 RunOutcomeTracker 通过 eventBus 订阅 run.end | 检查 agentRuns 表 + tracker 窗口 |
| S2: 连续 N 次失败后提议 prompt 变体 | §2 D1 滑动窗口 + §4.2 FailureAnalyzer + §4.3 PromptMutator | 达到阈值后调用 trigger API |
| S3: 提议的变体被审批门禁拦截 | §2 D3 复用 PAAC approvals + §5.1 prompt_proposals 表 | 审批前 proposal.status 为 pending |
| S4: 审批通过后 prompt 更新 + 新 skill 版本创建 | §2 D4 + §4.1 Phase 4 MutationApplicator | 检查 agent_skills 新增行 + agent.systemPrompt 更新 |
| S5: 回滚 < 1s | §7.1 引用切换机制 (SQL UPDATE) | 测量 rollback API 响应时间 |
| S6: 降级自动检测并停止突变 | §7.2 RegressionDetector | 突变后手动制造失败 → 检查 regression_detected 标志 |

---

## 附录: 关键源码路径

| 文件 | 说明 |
|------|------|
| `src/server/self-improve/service.ts` | SelfImprovementService 主协调器 |
| `src/server/self-improve/outcome-tracker.ts` | RunOutcomeTracker 滑动窗口 |
| `src/server/self-improve/failure-analyzer.ts` | FailureAnalyzer 失败模式分析 |
| `src/server/self-improve/prompt-mutator.ts` | PromptMutator LLM 生成变体 |
| `src/server/self-improve/mutation-applicator.ts` | MutationApplicator 版本+回滚 |
| `src/server/self-improve/regression-detector.ts` | RegressionDetector 降级监控 |
| `src/server/self-improve/proposal-store.ts` | PromptProposalStore 提案持久化 |
| `src/server/paac-approval-service.ts` | PAAC 审批服务 (复用+扩展) |
| `src/components/paac/git-diff-review-panel.tsx` | Diff 展示 UI (复用) |
| `src/db/schema.ts` | 数据库 schema (agent_skills, agent_runs) |
| `src/server/event-bus.ts` | 事件总线 (复用) |
