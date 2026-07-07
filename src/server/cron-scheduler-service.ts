/**
 * Cron Scheduler Service — V2.4 Cron 调度服务
 *
 * 注册 Cron 任务、执行 Cron 触发，
 * 并写入 cron_runs 表记录每次执行。
 */
import { and, eq, lte } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { CronJobRow, CronRunRow } from '@/db/schema'

// ─── ID helpers ────────────────────────────────────────────────

function newCronRunId() {
  return `cr_${Math.random().toString(36).slice(2, 10)}`
}

// ─── Cron 调度器状态 ───────────────────────────────────────────

let _schedulerInterval: ReturnType<typeof setInterval> | null = null

// ─── Schedule 解析（兼容 cron-service.ts 格式） ──────────────

const SCHEDULE_RE = /^(\d+)\s*(min|hour|day|week|month|s|m|h|d|w)$/i

/**
 * 解析人类可读的调度字符串为下一次执行的时间戳。
 *
 * 支持的格式：
 *   "5 min"  — 每 5 分钟
 *   "1 hour" — 每小时
 *   "1 day"  — 每天
 *   "30 s"   — 每 30 秒
 *
 * 返回 Date.now() + 间隔，解析失败返回 -1。
 */
export function parseSchedule(schedule: string): number {
  const match = schedule.trim().match(SCHEDULE_RE)
  if (!match) return -1

  const value = parseInt(match[1], 10)
  if (value <= 0) return -1

  const unit = match[2].toLowerCase()
  const ms: Record<string, number> = {
    s: 1000,
    min: 60_000,
    m: 60_000,
    hour: 3_600_000,
    h: 3_600_000,
    day: 86_400_000,
    d: 86_400_000,
    week: 604_800_000,
    w: 604_800_000,
  }

  const multiplier = ms[unit]
  if (!multiplier) return -1

  return Date.now() + value * multiplier
}

// ─── 注册 Cron Job ─────────────────────────────────────────────

export interface ScheduleCronJobArgs {
  jobId: string
  expression: string
  prompt: string
}

/**
 * 注册一个 Cron 任务。
 * 更新 cron_jobs 表的 schedule 和 prompt，并计算下次运行时间。
 */
export async function scheduleCronJob(
  jobId: string,
  expression: string,
  prompt: string,
): Promise<CronJobRow> {
  const job = await db.query.cronJobs.findFirst({
    where: eq(schema.cronJobs.id, jobId),
  })
  if (!job) {
    throw new Error(`Cron job not found: ${jobId}`)
  }

  const nextRunAt = parseSchedule(expression)
  if (nextRunAt <= 0) {
    throw new Error(`Invalid cron expression: ${expression}`)
  }

  const now = Date.now()
  await db
    .update(schema.cronJobs)
    .set({
      schedule: expression,
      prompt,
      nextRunAt,
      updatedAt: now,
    })
    .where(eq(schema.cronJobs.id, jobId))

  const updated = await db.query.cronJobs.findFirst({
    where: eq(schema.cronJobs.id, jobId),
  })
  return updated as unknown as CronJobRow
}

// ─── 执行 Cron ─────────────────────────────────────────────────

/**
 * 执行一次 Cron 触发。
 * 写入 cron_runs 表记录执行状态。
 */
export async function executeCronRun(jobId: string): Promise<CronRunRow> {
  const job = await db.query.cronJobs.findFirst({
    where: eq(schema.cronJobs.id, jobId),
  })
  if (!job) {
    throw new Error(`Cron job not found: ${jobId}`)
  }

  const now = Date.now()
  const runId = newCronRunId()

  // 写入 cron_runs 表
  await db.insert(schema.cronRuns).values({
    id: runId,
    cron_job_id: jobId,
    run_id: null,
    trigger_time: now,
    status: 'running',
    error: null,
    created_at: now,
  })

  try {
    // 更新 job 状态
    const nextRunAt = parseSchedule(job.schedule)
    await db
      .update(schema.cronJobs)
      .set({
        lastRunAt: now,
        lastRunStatus: 'success',
        nextRunAt: nextRunAt > 0 ? nextRunAt : now + 3_600_000,
        updatedAt: now,
      })
      .where(eq(schema.cronJobs.id, jobId))

    // 更新 cron_runs 为完成
    await db
      .update(schema.cronRuns)
      .set({ status: 'completed', run_id: runId })
      .where(eq(schema.cronRuns.id, runId))
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err)

    // 标记失败
    await db
      .update(schema.cronJobs)
      .set({
        lastRunAt: now,
        lastRunStatus: 'failed',
        updatedAt: now,
      })
      .where(eq(schema.cronJobs.id, jobId))

    await db
      .update(schema.cronRuns)
      .set({ status: 'failed', error: errorMsg })
      .where(eq(schema.cronRuns.id, runId))
  }

  const row = await db.query.cronRuns.findFirst({
    where: eq(schema.cronRuns.id, runId),
  })
  return row as unknown as CronRunRow
}

// ─── Scheduler ─────────────────────────────────────────────────

/**
 * 启动 Cron 调度器。每 30 秒轮询一次到期任务。
 * 幂等——多次调用安全。
 */
export function startCronScheduler(): void {
  if (_schedulerInterval) {
    console.warn('[cron-scheduler] Scheduler already running')
    return
  }

  const tick = async () => {
    try {
      const now = Date.now()
      const dueJobs = await db.query.cronJobs.findMany({
        where: and(
          eq(schema.cronJobs.enabled, true),
          lte(schema.cronJobs.nextRunAt, now),
        ),
      })

      for (const job of dueJobs) {
        try {
          await executeCronRun(job.id)
        } catch (err) {
          console.warn(
            `[cron-scheduler] Failed to execute job ${job.id}:`,
            err instanceof Error ? err.message : String(err),
          )
        }
      }
    } catch (err) {
      console.warn(
        '[cron-scheduler] Tick error:',
        err instanceof Error ? err.message : String(err),
      )
    }
  }

  // 立即执行一次，然后每 30 秒
  tick()
  _schedulerInterval = setInterval(tick, 30_000)
}

/**
 * 停止 Cron 调度器。
 */
export function stopCronScheduler(): void {
  if (_schedulerInterval) {
    clearInterval(_schedulerInterval)
    _schedulerInterval = null
  }
}

// ─── Query ──────────────────────────────────────────────────────

/**
 * 查询 Cron 运行记录。
 */
export async function listCronRuns(
  jobId?: string,
  limit = 50,
): Promise<CronRunRow[]> {
  const where = jobId
    ? eq(schema.cronRuns.cron_job_id, jobId)
    : undefined

  const rows = await db.query.cronRuns.findMany({
    where,
    orderBy: (t, { desc }) => [desc(t.created_at)],
    limit,
  })
  return rows as unknown as CronRunRow[]
}
