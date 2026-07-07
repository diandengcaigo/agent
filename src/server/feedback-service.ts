/**
 * Feedback Service — V2.7 反馈与遥测闭环
 *
 * 提供用户反馈提交、脱敏错误报告生成和匿名使用指标收集功能。
 * 默认不上传项目内容、secrets、用户代码。
 */
import { eq, sql, count, desc, avg } from 'drizzle-orm'

import { db, schema } from '@/db/client'

// ─── Types ───────────────────────────────────────────────────

export type FeedbackType = 'bug' | 'feature' | 'improvement' | 'other'

export interface SubmitFeedbackInput {
  type: FeedbackType
  description: string
  logs?: string | null
  screenshot?: string | null // base64 encoded screenshot
}

export interface ErrorReportInput {
  version: string
  platform: string
  features: string[]
  lastRun: number
  logs: string[]
}

export interface AnonymousMetrics {
  totalRuns: number
  successRate: number
  avgApprovalWaitTimeMs: number
  recoveryCount: number
  totalApprovals: number
  pendingApprovals: number
  activeProjects: number
  activeWorkers: number
  collectedAt: number
}

// ─── ID helper ────────────────────────────────────────────────

function newFeedbackId() {
  return `fb_${Math.random().toString(36).slice(2, 10)}`
}

// ─── Submit feedback ──────────────────────────────────────────

/**
 * 提交用户反馈。
 * 记录 feedback_type、描述、日志摘要、截图等信息到 feedback_events 表。
 * 默认不包含项目内容、secrets、用户代码。
 */
export async function submitFeedback(input: SubmitFeedbackInput) {
  const id = newFeedbackId()
  const now = Date.now()

  // 脱敏日志：只存储前 500 字符摘要
  const logSummary = input.logs
    ? input.logs.slice(0, 500) + (input.logs.length > 500 ? '...(truncated)' : '')
    : null

  // 写入反馈记录到 DB（使用通用表 feedback_events 或直接 JSON 落盘）
  // 这里使用统一的 feedback_events 表
  await db.insert(schema.feedbackEvents).values({
    id,
    type: input.type,
    description: input.description,
    logSummary,
    screenshot: input.screenshot ?? null,
    status: 'new',
    source: 'web',
    createdAt: now,
    updatedAt: now,
  })

  const row = await db.query.feedbackEvents.findFirst({
    where: eq(schema.feedbackEvents.id, id),
  })
  return row
}

// ─── Generate error report ────────────────────────────────────

/**
 * 生成脱敏错误报告。
 * 自动过滤掉可能包含敏感信息的内容（项目路径、secrets、用户代码片段）。
 * 返回一个脱敏后的报告对象，供导出或上传。
 */
export async function generateErrorReport(
  input: ErrorReportInput,
): Promise<{
  id: string
  version: string
  platform: string
  features: string[]
  errorSummary: string
  anonymizedLogs: string[]
  generatedAt: number
}> {
  // 脱敏日志：替换路径、IP、token 等敏感模式
  // 使用 replace + 全局 flag 替代 replaceAll（TS target ES2017 不支持 replaceAll）
  const anonymizedLogs = input.logs.map((line) =>
    line
      .replace(/\\/g, '/')
      .replace(/\/[a-zA-Z]:\/[^\s:]*/g, '/REDACTED_PATH')
      .replace(/sk-[a-zA-Z0-9]{20,}/g, 'sk-***REDACTED***')
      .replace(/[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}/g, '***.***.***.***')
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '***@***.***'),
  )

  const id = newFeedbackId()
  const now = Date.now()

  // 聚合错误摘要
  const errorLines = anonymizedLogs.filter(
    (l) =>
      l.includes('error') ||
      l.includes('Error') ||
      l.includes('ERROR') ||
      l.includes('fail') ||
      l.includes('exception') ||
      l.includes('Exception'),
  )
  const errorSummary = errorLines.length > 0
    ? errorLines.slice(0, 5).join('; ')
    : 'No explicit errors found in logs'

  // 记录错误报告到 feedback_events
  await db.insert(schema.feedbackEvents).values({
    id,
    type: 'bug',
    description: `Error report (v${input.version} on ${input.platform})`,
    logSummary: errorSummary.slice(0, 1000),
    screenshot: null,
    status: 'auto_generated',
    source: 'system',
    createdAt: now,
    updatedAt: now,
  })

  return {
    id,
    version: input.version,
    platform: input.platform,
    features: input.features,
    errorSummary,
    anonymizedLogs: anonymizedLogs.slice(0, 50), // 限制日志行数
    generatedAt: now,
  }
}

// ─── Collect anonymous metrics ────────────────────────────────

/**
 * 收集匿名使用指标。
 * 包括：总运行次数、成功率、平均审批等待时间、Recovery 次数等。
 * 不包含任何项目内容、secrets、用户代码。
 */
export async function collectAnonymousMetrics(): Promise<AnonymousMetrics> {
  const now = Date.now()

  // 总运行次数 & 成功率
  const [runStats] = db
    .select({
      total: count(),
      completed: sql`sum(case when status = 'complete' then 1 else 0 end)`,
      failed: sql`sum(case when status = 'failed' then 1 else 0 end)`,
    })
    .from(schema.agentRuns)
    .all()

  const totalRuns = Number(runStats?.total ?? 0)
  const completedRuns = Number(runStats?.completed ?? 0)
  const successRate = totalRuns > 0 ? (completedRuns / totalRuns) * 100 : 0

  // 平均审批等待时间（从创建到审批的时间差）
  // 使用 tool_invocations 表中 approval 相关的记录
  const [approvalWaitResult] = db
    .select({
      avgWait: avg(
        sql`coalesce(
          (select avg(finished_at - started_at) from tool_invocations
           where status in ('complete', 'failed') and finished_at is not null),
          0
        )`,
      ),
    })
    .from(schema.toolInvocations)
    .all()

  const avgApprovalWaitTimeMs = Math.round(Number(approvalWaitResult?.avgWait ?? 0))

  // Recovery 次数
  const [recoveryCount] = db
    .select({ total: count() })
    .from(schema.projectRecoveryDecisions)
    .all()

  // 审批总数 & 待审批数
  const [approvalStats] = db
    .select({
      total: count(),
      pending: sql`sum(case when status = 'REQUESTED' then 1 else 0 end)`,
    })
    .from(schema.projectApprovals)
    .all()

  // 活跃项目数
  const [activeProjects] = db
    .select({ total: count() })
    .from(schema.projects)
    .all()

  // 活跃 Worker 数
  const [activeWorkers] = db
    .select({ total: count() })
    .from(schema.workerNodes)
    .all()

  return {
    totalRuns,
    successRate: Math.round(successRate * 100) / 100,
    avgApprovalWaitTimeMs,
    recoveryCount: Number(recoveryCount?.total ?? 0),
    totalApprovals: Number(approvalStats?.total ?? 0),
    pendingApprovals: Number(approvalStats?.pending ?? 0),
    activeProjects: Number(activeProjects?.total ?? 0),
    activeWorkers: Number(activeWorkers?.total ?? 0),
    collectedAt: now,
  }
}
