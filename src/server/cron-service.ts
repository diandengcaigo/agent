/**
 * Cron Service — L3 Application Service for scheduled agent runs.
 *
 * Handles cron job CRUD, parsing cron schedules, and scheduling recurring
 * agent runs with skill injection and conversation/agent resolution.
 */
import { and, eq, lte } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { CronJobRow } from '@/db/schema'
import { recordAuditEventOn } from '@/server/audit-service'
import {
  buildControlPlaneAuditMetadata,
  summarizeChangedFields,
} from '@/server/control-plane-audit'

export class CronServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'CRON_INVALID_SCHEDULE'
      | 'CRON_JOB_NOT_FOUND'
      | 'CRON_CONVERSATION_NOT_FOUND'
      | 'CRON_AGENT_NOT_FOUND'
      | 'CRON_JOB_UPDATE_MISSING_ROW',
  ) {
    super(message)
    this.name = 'CronServiceError'
  }
}
// ─── ID helpers ────────────────────────────────────────────────
function newCronJobId() {
  return `cj_${Math.random().toString(36).slice(2, 10)}`
}

// ─── Cron service state ───────────────────────────────────────
let _schedulerInterval: ReturnType<typeof setInterval> | null = null

// ─── Schedule parsing (simple cron-ish) ───────────────────────
const SCHEDULE_RE = /^(\d+)\s*(min|hour|day|week|month|s|m|h|d|w)$/i

/**
 * Parse a human-readable schedule string into the next run timestamp.
 *
 * Supported formats:
 *   "5 min"  — every 5 minutes
 *   "1 hour" — every hour
 *   "1 day"  — every day
 *   "30 s"   — every 30 seconds
 *
 * Returns Date.now() + interval on success, or -1 if unparseable.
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

// ─── CRUD ──────────────────────────────────────────────────────

export interface CreateCronJobArgs {
  name: string
  schedule: string
  prompt: string
  skillIds?: string[]
  agentId: string
  conversationId: string
  enabled?: boolean
}

export async function createCronJob(args: CreateCronJobArgs): Promise<CronJobRow> {
  const id = newCronJobId()
  const now = Date.now()
  const nextRunAt = parseSchedule(args.schedule)
  if (nextRunAt <= 0) {
    throw new CronServiceError(`Invalid schedule: ${args.schedule}`, 'CRON_INVALID_SCHEDULE')
  }

  return db.transaction((tx) => {
    const row = {
      id,
      name: args.name,
      schedule: args.schedule,
      prompt: args.prompt,
      skillIds: args.skillIds ?? [],
      agentId: args.agentId,
      conversationId: args.conversationId,
      enabled: args.enabled ?? true,
      lastRunAt: null,
      lastRunStatus: null,
      nextRunAt,
      createdAt: now,
      updatedAt: now,
    }

    tx.insert(schema.cronJobs).values(row).run()

    const inserted = tx.select().from(schema.cronJobs).where(eq(schema.cronJobs.id, id)).get()
    if (!inserted) {
      throw new CronServiceError('Cron job insert succeeded but row missing', 'CRON_JOB_UPDATE_MISSING_ROW')
    }

    recordAuditEventOn(tx, {
      entityType: 'control_plane',
      entityId: inserted.id,
      action: 'created',
      actorId: null,
      metadata: buildControlPlaneAuditMetadata({
        resourceType: 'cron-job',
        resourceId: inserted.id,
        actorType: 'user',
        result: 'success',
        changeSummary: {
          name: inserted.name,
          schedule: inserted.schedule,
          enabled: inserted.enabled,
          skillIds: inserted.skillIds,
          agentId: inserted.agentId,
          conversationId: inserted.conversationId,
        },
      }),
    })

    return inserted as CronJobRow
  })
}

export interface UpdateCronJobArgs {
  name?: string
  schedule?: string
  prompt?: string
  skillIds?: string[]
  agentId?: string
  conversationId?: string
  enabled?: boolean
}

export async function updateCronJob(
  id: string,
  patch: UpdateCronJobArgs,
): Promise<CronJobRow> {
  const now = Date.now()
  return db.transaction((tx) => {
    const job = tx.select().from(schema.cronJobs).where(eq(schema.cronJobs.id, id)).get()
    if (!job) throw new CronServiceError(`Cron job not found: ${id}`, 'CRON_JOB_NOT_FOUND')

    const updates: Record<string, unknown> = { updatedAt: now }

    if (patch.name !== undefined) updates.name = patch.name
    if (patch.schedule !== undefined) {
      const next = parseSchedule(patch.schedule)
      if (next <= 0) {
        throw new CronServiceError(`Invalid schedule: ${patch.schedule}`, 'CRON_INVALID_SCHEDULE')
      }
      updates.schedule = patch.schedule
      updates.nextRunAt = next
    }
    if (patch.prompt !== undefined) updates.prompt = patch.prompt
    if (patch.skillIds !== undefined) updates.skillIds = patch.skillIds
    if (patch.agentId !== undefined) updates.agentId = patch.agentId
    if (patch.conversationId !== undefined) updates.conversationId = patch.conversationId
    if (patch.enabled !== undefined) updates.enabled = patch.enabled ? 1 : 0

    tx.update(schema.cronJobs).set(updates).where(eq(schema.cronJobs.id, id)).run()

    const updated = tx.select().from(schema.cronJobs).where(eq(schema.cronJobs.id, id)).get()
    if (!updated) {
      throw new CronServiceError(
        'Update succeeded but row missing afterwards',
        'CRON_JOB_UPDATE_MISSING_ROW',
      )
    }

    recordAuditEventOn(tx, {
      entityType: 'control_plane',
      entityId: updated.id,
      action: 'updated',
      actorId: null,
      metadata: buildControlPlaneAuditMetadata({
        resourceType: 'cron-job',
        resourceId: updated.id,
        actorType: 'user',
        result: 'success',
        changeSummary: summarizeChangedFields(
          {
            name: job.name,
            schedule: job.schedule,
            prompt: job.prompt,
            skillIds: job.skillIds,
            agentId: job.agentId,
            conversationId: job.conversationId,
            enabled: job.enabled,
          },
          {
            name: updated.name,
            schedule: updated.schedule,
            prompt: updated.prompt,
            skillIds: updated.skillIds,
            agentId: updated.agentId,
            conversationId: updated.conversationId,
            enabled: updated.enabled,
          },
          ['name', 'schedule', 'prompt', 'skillIds', 'agentId', 'conversationId', 'enabled'],
        ),
      }),
    })

    return updated
  })
}

export async function deleteCronJob(id: string): Promise<void> {
  return db.transaction((tx) => {
    const current = tx.select().from(schema.cronJobs).where(eq(schema.cronJobs.id, id)).get()
    if (!current) {
      throw new CronServiceError(`Cron job not found: ${id}`, 'CRON_JOB_NOT_FOUND')
    }

    tx.delete(schema.cronJobs).where(eq(schema.cronJobs.id, id)).run()

    recordAuditEventOn(tx, {
      entityType: 'control_plane',
      entityId: current.id,
      action: 'deleted',
      actorId: null,
      metadata: buildControlPlaneAuditMetadata({
        resourceType: 'cron-job',
        resourceId: current.id,
        actorType: 'user',
        result: 'success',
        changeSummary: {
          name: current.name,
          schedule: current.schedule,
          enabled: current.enabled,
          agentId: current.agentId,
          conversationId: current.conversationId,
        },
      }),
    })
  })
}

// ─── Execution ─────────────────────────────────────────────────

function createTriggerMessageId() {
  return `msg_${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Execute a single cron job: create a user message in its conversation,
 * and spawn an AgentRunner run for the job's agent with prompt+sessions injected.
 */
export async function triggerCronJob(id: string): Promise<{ runId: string }> {
  const job = await db.query.cronJobs.findFirst({
    where: eq(schema.cronJobs.id, id),
  })
  if (!job) throw new CronServiceError(`Cron job not found: ${id}`, 'CRON_JOB_NOT_FOUND')

  // Verify conversation exists
  const conv = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, job.conversationId),
  })
  if (!conv) {
    throw new CronServiceError(
      `Conversation not found: ${job.conversationId}`,
      'CRON_CONVERSATION_NOT_FOUND',
    )
  }

  // Verify agent exists
  const agent = await db.query.agents.findFirst({
    where: eq(schema.agents.id, job.agentId),
  })
  if (!agent) {
    throw new CronServiceError(`Agent not found: ${job.agentId}`, 'CRON_AGENT_NOT_FOUND')
  }

  // Create a user-trigger message
  const now = Date.now()
  const messageId = createTriggerMessageId()
  await db.insert(schema.messages).values({
    id: messageId,
    conversationId: job.conversationId,
    role: 'user',
    parts: [{ type: 'text', content: job.prompt }],
    status: 'complete',
    mentionedAgentIds: [job.agentId],
    parentMessageId: null,
    createdAt: now,
  })

  // Update conversation timestamp
  await db
    .update(schema.conversations)
    .set({ updatedAt: now })
    .where(eq(schema.conversations.id, job.conversationId))

  // Spawn agent run (single invocation)
  const { AgentRunner } = await import('@/server/agent-runner')
  const { runId, promise: runPromise } = AgentRunner.run({
    agentId: job.agentId,
    conversationId: job.conversationId,
    triggerMessageId: messageId,
    overridePrompt: job.prompt,
  })

  // Record the trigger immediately, but only mark success after the run settles.
  const nextRunAt = parseSchedule(job.schedule)
  await db
    .update(schema.cronJobs)
    .set({
      lastRunAt: now,
      lastRunStatus: null,
      nextRunAt: nextRunAt > 0 ? nextRunAt : now + 3_600_000,
      updatedAt: now,
    })
    .where(eq(schema.cronJobs.id, id))

  void runPromise
    .then(() =>
      db
        .update(schema.cronJobs)
        .set({ lastRunStatus: 'success', updatedAt: Date.now() })
        .where(eq(schema.cronJobs.id, id)),
    )
    .catch((err) => {
      console.warn(`[cron-service] job ${id} run failed:`, err)
      db.update(schema.cronJobs)
        .set({ lastRunStatus: 'failed', updatedAt: Date.now() })
        .where(eq(schema.cronJobs.id, id))
        .catch(() => {})
    })

  return { runId }
}

// ─── Scheduler ─────────────────────────────────────────────────

/**
 * Start the cron scheduler. Polls every 30 seconds for due jobs and
 * spawns agent runs. Idempotent — calling multiple times is safe.
 */
export function startCronScheduler(): void {
  if (_schedulerInterval) {
    console.warn('[cron-service] Scheduler already running')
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
          await triggerCronJob(job.id)
        } catch (err) {
          console.warn(
            `[cron-service] Failed to trigger job ${job.id}:`,
            err instanceof Error ? err.message : String(err),
          )
          // Still update next run to avoid tight retry loops
          const nextRunAt = parseSchedule(job.schedule)
          await db
            .update(schema.cronJobs)
            .set({
              nextRunAt: nextRunAt > 0 ? nextRunAt : now + 3_600_000,
              updatedAt: now,
            })
            .where(eq(schema.cronJobs.id, job.id))
            .catch(() => {})
        }
      }
    } catch (err) {
      console.warn(
        '[cron-service] Scheduler tick error:',
        err instanceof Error ? err.message : String(err),
      )
    }
  }

  // Run immediately, then every 30 seconds
  tick()
  _schedulerInterval = setInterval(tick, 30_000)
}

/**
 * Stop the cron scheduler. Safe to call even if not running.
 */
export function stopCronScheduler(): void {
  if (_schedulerInterval) {
    clearInterval(_schedulerInterval)
    _schedulerInterval = null
  }
}
