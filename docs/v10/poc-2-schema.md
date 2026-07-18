# POC-2 Schema — 新增表和类型定义

> **关联**: POC-2 Self-Improving Agent  
> **分析层组件**: FailureAnalyzer · PromptMutator  
> **版本**: v0.1 (POC)

---

## 1. 现有复用表: `agent_runs`

FailureAnalyzer 直接从 `agent_runs` 表读取历史 run 数据, 不新增存储。

| 列 | 类型 | 用途 |
|----|------|------|
| `id` | `TEXT PK` | Run ID |
| `agent_id` | `TEXT FK → agents.id` | 关联 Agent |
| `status` | `TEXT` | 枚举: `created\|queued\|running\|waiting_approval\|complete\|failed\|aborted\|cancelled\|finalized` |
| `error` | `TEXT?` | 错误信息 |
| `usage` | `JSON?` | RunUsage (token 用量) |
| `started_at` | `INTEGER` | 开始时间 |
| `finished_at` | `INTEGER?` | 结束时间 |

**查询模式**: `SELECT id, status, error, finished_at FROM agent_runs WHERE agent_id = ? AND status IN ('complete','failed','aborted','cancelled','finalized') ORDER BY finished_at DESC LIMIT ?`

---

## 2. 新增类型定义 (TypeScript)

### 2.1 `failure-analyzer.ts` — 失败分析

```typescript
// 错误类型分类
type ErrorCategory =
  | 'adapter_error'    // LLM/Adapter 调用异常
  | 'tool_exec_error'  // 工具执行失败
  | 'timeout_error'    // 超时
  | 'content_filter'   // 内容过滤拦截
  | 'other'            // 未知错误

// 单次 run 结果摘要
interface RunOutcome {
  runId: string
  status: 'complete' | 'failed' | 'aborted' | 'cancelled' | 'finalized'
  error?: string | null
  finishedAt: number
  isFailure: boolean  // failed / aborted / cancelled 视为失败
}

// 错误模式聚合
interface ErrorPattern {
  category: ErrorCategory
  count: number
  examples: string[]  // 最多 3 条错误示例
}

// 失败分析结果
interface FailureAnalysis {
  shouldMutate: boolean        // 是否触发变异
  reason: string               // 分析原因描述
  recentRuns: RunOutcome[]     // 滑动窗口 run 列表
  stats: {
    total: number              // 窗口内总 run 数
    failures: number           // 失败 run 数
    successRate: number        // 成功率 (%)
  }
  errorPatterns: ErrorPattern[] // 聚合错误模式
  primaryIssue?: ErrorCategory  // 最主要错误类型
  suggestedFix?: string         // 建议修复方向
  consecutiveFailures: number  // 连续失败次数
}
```

### 2.2 `prompt-mutator.ts` — Prompt 变异

```typescript
// 变异策略
type MutationStrategy =
  | 'add_instruction'   // 根据失败类别添加指令
  | 'simplify_prompt'   // 简化 prompt (移除低效指令)
  | 'adjust_tone'       // 调整语气/长度
  | 'combined'          // 组合策略

// Prompt 变异结果
interface PromptMutation {
  agentId: string
  oldPrompt: string         // 原始 prompt
  newPrompt: string         // 变异后 prompt
  diff: string              // Unified diff 格式
  strategy: MutationStrategy
  reasoning: string         // 策略选择理由
  confidence: number        // 置信度 (0-1)
}

// 变体验证结果
interface ValidationResult {
  valid: boolean
  errors: string[]
}
```

---

## 3. 配置扩展 (设计 — POC-2 Phase 3 实现)

### 3.1 Agent 配置扩展 (`agents` 表)

```typescript
// 新增 JSON 字段: agents 表
selfImprove: text('self_improve', { mode: 'json' }).$type<SelfImproveConfig>()

interface SelfImproveConfig {
  enabled: boolean            // 默认 false (V9 兼容)
  windowSize: number          // 滑动窗口大小 (默认 10)
  failThreshold: number       // 连续失败触发阈值 (默认 3)
  cooldownMins: number        // 提议后冷却时间 (默认 60)
  analysisStrategy: 'error_pattern' | 'token_efficiency' | 'combined'
}

// 新增布尔字段: agents 表
regressionDetected: integer('regression_detected', { mode: 'boolean' }).default(false)
```

### 3.2 `agent_skills` 表扩展 (设计 — POC-2 Phase 3 实现)

```typescript
// 新增字段
parentSkillId: text('parent_skill_id')       // 指向被替换的上个版本
version: integer('version').default(1)        // 版本号
mutationReason: text('mutation_reason')       // 突变原因
proposalId: text('proposal_id')               // 关联 PAAC 提案 ID
isActive: integer('is_active', { mode: 'boolean' }).default(true)
```

### 3.3 新增 `prompt_proposals` 表 (设计 — POC-2 Phase 3 实现)

```typescript
export const promptProposals = sqliteTable('prompt_proposals', {
  id: text('id').primaryKey(),
  agentId: text('agent_id').notNull().references(() => agents.id),
  skillId: text('skill_id'),
  originalPrompt: text('original_prompt').notNull(),
  proposedPrompt: text('proposed_prompt').notNull(),
  diff: text('diff').notNull(),
  failingRunIds: text('failing_run_ids', { mode: 'json' }).$type<string[]>().notNull(),
  failureAnalysis: text('failure_analysis', { mode: 'json' }).$type<FailureAnalysis>().notNull(),
  confidence: real('confidence').notNull(),
  approvalId: text('approval_id'),
  status: text('status', {
    enum: ['pending', 'approved', 'rejected', 'applied', 'failed', 'cancelled']
  }).notNull().default('pending'),
  appliedSkillId: text('applied_skill_id'),
  rolledBackAt: integer('rolled_back_at'),
  createdAt: integer('created_at').notNull(),
  appliedAt: integer('applied_at'),
  rejectedAt: integer('rejected_at'),
  rejectedReason: text('rejected_reason'),
})
```

---

## 4. 组件接口契约

```typescript
// FailureAnalyzer
class FailureAnalyzer {
  constructor(options?: { windowSize?: number; failThreshold?: number })

  async analyze(
    agentId: string,
    windowSize?: number,
    failThreshold?: number,
  ): Promise<FailureAnalysis>

  // 静态工具
  static categorizeError(error?: string | null): ErrorCategory
  static getSuggestedFix(category: ErrorCategory, examples: string[]): string
}

// PromptMutator
class PromptMutator {
  async mutate(
    agentId: string,
    currentPrompt: string,
    analysis: FailureAnalysis,
  ): Promise<PromptMutation>

  // 静态工具
  static computeDiff(original: string, modified: string): string
  static validateProposal(
    original: string,
    proposed: string,
    strategy: MutationStrategy,
  ): ValidationResult
}
```

---

## 5. 数据流

```
Agent Run 完成
     │
     ▼
agent_runs 表写入 (已有)
     │
     ▼
FailureAnalyzer.analyze(agentId)
  ├─ SELECT ... FROM agent_runs ... LIMIT 10
  ├─ 归类错误类型
  ├─ 检测连续失败 (阈值 3)
  └─ 返回 FailureAnalysis
     │
     ▼
PromptMutator.mutate(agentId, currentPrompt, analysis)
  ├─ 选择策略 (add_instruction / simplify / adjust_tone / combined)
  ├─ 生成 prompt 变体
  ├─ 计算 unified diff
  ├─ 验证合法性
  └─ 返回 PromptMutation
     │
     ▼
(待 Phase 3) 提交 PAAC 审批门禁
```
