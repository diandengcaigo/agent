import { count, desc, eq, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ConsoleActivityItem, ConsoleDashboardSnapshot, ConsoleHealthSummary } from '@/shared/console-dashboard'

const ACTIVE_WORKER_STATUSES = ['online', 'busy'] as const
const IDLE_WORKER_STATUSES = ['standby'] as const
const OFFLINE_WORKER_STATUSES = ['offline', 'private'] as const

export async function getConsoleDashboardSnapshot(): Promise<ConsoleDashboardSnapshot> {
  const [health, activities] = await Promise.all([
    getConsoleHealthSummary(),
    getConsoleActivityFeed(),
  ])

  return { health, activities }
}

export async function getConsoleHealthSummary(): Promise<ConsoleHealthSummary> {
  const [
    [projectCount],
    [runningTaskCount],
    [pendingApprovalCount],
    [activeWorkerCount],
    [idleWorkerCount],
    [offlineWorkerCount],
  ] = await Promise.all([
    db.select({ total: count() }).from(schema.projects).all(),
    db.select({ total: count() })
      .from(schema.projectTasks)
      .where(eq(schema.projectTasks.status, 'RUNNING'))
      .all(),
    db.select({ total: count() })
      .from(schema.projectApprovals)
      .where(eq(schema.projectApprovals.status, 'REQUESTED'))
      .all(),
    db.select({ total: count() }).from(schema.workerNodes).where(inArray(schema.workerNodes.status, ACTIVE_WORKER_STATUSES)).all(),
    db.select({ total: count() }).from(schema.workerNodes).where(inArray(schema.workerNodes.status, IDLE_WORKER_STATUSES)).all(),
    db.select({ total: count() }).from(schema.workerNodes).where(inArray(schema.workerNodes.status, OFFLINE_WORKER_STATUSES)).all(),
  ])
  const activeWorkers = activeWorkerCount?.total ?? 0
  const idleWorkers = idleWorkerCount?.total ?? 0
  const offlineWorkers = offlineWorkerCount?.total ?? 0
  const totalWorkers = activeWorkers + idleWorkers + offlineWorkers

  return {
    totalProjects: projectCount?.total ?? 0,
    runningTasks: runningTaskCount?.total ?? 0,
    pendingApprovals: pendingApprovalCount?.total ?? 0,
    activeWorkers,
    idleWorkers,
    offlineWorkers,
    totalWorkers,
    uptime: process.uptime(),
  }
}

export async function getConsoleActivityFeed(limit = 20): Promise<ConsoleActivityItem[]> {
  const safeLimit = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 100) : 20
  const [activities, projects] = await Promise.all([
    db.query.projectEvents.findMany({
      orderBy: [desc(schema.projectEvents.createdAt)],
      limit: safeLimit,
    }),
    db.query.projects.findMany(),
  ])

  const projectNameById = new Map(projects.map((project) => [project.id, project.name]))

  return activities.map((activity) => ({
    id: activity.id,
    type: normalizeActivityType(activity.type),
    message: describeActivity(activity.type, projectNameById.get(activity.projectId), activity.payload),
    timestamp: activity.createdAt,
    projectName: projectNameById.get(activity.projectId),
  }))
}

function normalizeActivityType(value: string): ConsoleActivityItem['type'] {
  switch (value) {
    case 'created':
    case 'updated':
    case 'deleted':
    case 'approved':
    case 'rejected':
    case 'executed':
    case 'expired':
    case 'completed':
    case 'failed':
    case 'run':
    case 'approval':
    case 'deploy':
    case 'error':
    case 'review':
      return value
    default:
      return 'run'
  }
}

function describeActivity(
  type: string,
  projectName: string | undefined,
  payload: Record<string, unknown>,
): string {
  const prefix = projectName ?? 'Project'
  const detail = extractActivityDetail(payload)
  const label = {
    created: 'created',
    updated: 'updated',
    deleted: 'deleted',
    approved: 'approved',
    rejected: 'rejected',
    executed: 'executed',
    expired: 'expired',
    completed: 'completed',
    failed: 'failed',
    run: 'run event',
    approval: 'approval event',
    deploy: 'deploy event',
    error: 'error event',
    review: 'review event',
  }[normalizeActivityType(type)]

  return detail ? `${prefix} · ${label} · ${detail}` : `${prefix} · ${label}`
}

function extractActivityDetail(payload: Record<string, unknown>): string | null {
  const title = payload.title
  if (typeof title === 'string' && title.trim()) return title.trim()
  const message = payload.message
  if (typeof message === 'string' && message.trim()) return message.trim()
  const status = payload.status
  if (typeof status === 'string' && status.trim()) return status.trim()
  return null
}
