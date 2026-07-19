import { desc, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectTaskRow, WorkerLeaseRow, WorkerNodeRow } from '@/db/schema'
import type {
  RunnerSchedulerCandidate,
  RunnerSchedulerQueueItem,
  RunnerSchedulerSnapshot,
} from '@/shared/roadmap-domain-contracts'

const SCHEDULABLE_STATUSES: ProjectTaskRow['status'][] = ['READY', 'WAITING_DEPENDENCY', 'BLOCKED', 'RUNNING']
const MAX_QUEUE_ITEMS = 20

export async function getRunnerSchedulerSnapshot(): Promise<RunnerSchedulerSnapshot> {
  const [workers, leases, tasks] = await Promise.all([
    db.select().from(schema.workerNodes).orderBy(desc(schema.workerNodes.updatedAt)).all(),
    db.select().from(schema.workerLeases).orderBy(desc(schema.workerLeases.createdAt)).all(),
    db.query.projectTasks.findMany({
      where: inArray(schema.projectTasks.status, SCHEDULABLE_STATUSES),
      orderBy: [desc(schema.projectTasks.updatedAt)],
      limit: MAX_QUEUE_ITEMS,
    }),
  ])

  const activeLeases = leases.filter((lease) => lease.status === 'active')
  const activeLeasesByWorker = groupLeasesByWorker(activeLeases)
  const queue = tasks.map((task) => toQueueItem(task, workers, activeLeasesByWorker))

  return {
    generatedAt: Date.now(),
    summary: {
      workers: workers.length,
      online: workers.filter((worker) => worker.status === 'online' || worker.status === 'standby').length,
      busy: workers.filter((worker) => worker.status === 'busy').length,
      activeLeases: activeLeases.length,
      queuedTasks: queue.filter((item) => item.schedulingState === 'ready').length,
      noCapacityTasks: queue.filter((item) => item.schedulingState === 'no_capacity').length,
    },
    queue,
  }
}

function toQueueItem(
  task: ProjectTaskRow,
  workers: WorkerNodeRow[],
  activeLeasesByWorker: Map<string, WorkerLeaseRow[]>,
): RunnerSchedulerQueueItem {
  const requiredCapabilities = deriveRequiredCapabilities(task)
  const candidates = workers
    .map((worker) => scoreWorker(worker, requiredCapabilities, activeLeasesByWorker.get(worker.id) ?? []))
    .sort((a, b) => b.score - a.score || a.workerName.localeCompare(b.workerName))
  const recommended = candidates.find((candidate) => candidate.fit !== 'blocked') ?? null
  const leased = Boolean(task.leaseOwner && task.leaseExpiresAt && task.leaseExpiresAt > Date.now())

  return {
    taskId: task.id,
    projectId: task.projectId,
    title: task.title,
    status: task.status,
    requiredCapabilities,
    leaseOwner: task.leaseOwner,
    leaseExpiresAt: task.leaseExpiresAt,
    candidates,
    recommendedWorkerId: recommended?.workerId ?? null,
    schedulingState:
      task.status === 'BLOCKED' || task.status === 'WAITING_DEPENDENCY'
        ? 'blocked'
        : leased
          ? 'leased'
          : recommended
            ? 'ready'
            : 'no_capacity',
    nextAction:
      task.status === 'BLOCKED'
        ? 'Resolve blocker before scheduling.'
        : task.status === 'WAITING_DEPENDENCY'
          ? 'Wait for dependencies or release the dependency gate.'
          : leased
            ? 'Monitor the active lease and heartbeat.'
            : recommended
              ? `Candidate ${recommended.workerName} is the best current fit.`
              : 'No available runner matches the required capability set.',
  }
}

function scoreWorker(
  worker: WorkerNodeRow,
  requiredCapabilities: string[],
  activeLeases: WorkerLeaseRow[],
): RunnerSchedulerCandidate {
  const capabilities = parseCapabilities(worker.capabilities)
  const reasons: string[] = []

  if (worker.status === 'offline' || worker.status === 'private') {
    return {
      workerId: worker.id,
      workerName: worker.name,
      status: worker.status,
      score: 0,
      fit: 'blocked',
      reasons: [`Worker is ${worker.status}.`],
      activeLeaseCount: activeLeases.length,
      currentTaskId: worker.currentTaskId,
      lastHeartbeatAt: worker.lastHeartbeatAt,
    }
  }

  let score = worker.status === 'standby' ? 72 : worker.status === 'online' ? 80 : 46
  if (worker.cpuPercent !== null && worker.cpuPercent >= 85) {
    score -= 24
    reasons.push(`High CPU ${worker.cpuPercent}%.`)
  }
  if (worker.memoryTotalMb && worker.memoryUsedMb !== null) {
    const memoryPercent = Math.round((worker.memoryUsedMb / worker.memoryTotalMb) * 100)
    if (memoryPercent >= 85) {
      score -= 18
      reasons.push(`High memory ${memoryPercent}%.`)
    }
  }
  if (activeLeases.length > 0) {
    score -= activeLeases.length * 12
    reasons.push(`${activeLeases.length} active lease${activeLeases.length === 1 ? '' : 's'}.`)
  }

  const matched = requiredCapabilities.filter((capability) => capabilities.includes(capability))
  if (requiredCapabilities.length > 0) {
    const missing = requiredCapabilities.filter((capability) => !matched.includes(capability))
    score += Math.round((matched.length / requiredCapabilities.length) * 20)
    if (matched.length > 0) reasons.push(`Matches ${matched.join(', ')}.`)
    if (missing.length > 0) reasons.push(`Missing ${missing.join(', ')}.`)
  }

  score = Math.max(0, Math.min(100, score))
  return {
    workerId: worker.id,
    workerName: worker.name,
    status: worker.status,
    score,
    fit: score >= 70 ? 'strong' : score > 0 ? 'usable' : 'blocked',
    reasons: reasons.length > 0 ? reasons : ['Available with no active pressure signals.'],
    activeLeaseCount: activeLeases.length,
    currentTaskId: worker.currentTaskId,
    lastHeartbeatAt: worker.lastHeartbeatAt,
  }
}

function deriveRequiredCapabilities(task: ProjectTaskRow): string[] {
  const base = new Set<string>([task.role, task.kind])
  const text = `${task.acceptanceCriteria} ${task.expectedArtifacts}`.toLowerCase()
  if (task.status === 'REVIEW_REQUIRED') base.add('review')
  if (text.includes('test') || text.includes('verify')) base.add('test')
  return [...base].filter(Boolean)
}

function parseCapabilities(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

function groupLeasesByWorker(leases: WorkerLeaseRow[]): Map<string, WorkerLeaseRow[]> {
  const grouped = new Map<string, WorkerLeaseRow[]>()
  for (const lease of leases) {
    grouped.set(lease.workerId, [...(grouped.get(lease.workerId) ?? []), lease])
  }
  return grouped
}
