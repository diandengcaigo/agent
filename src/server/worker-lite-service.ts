import { and, desc, eq, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { newWorkerLeaseId, newWorkerNodeId } from '@/server/ids'

// ─── Types ──────────────────────────────────────────────────

export interface RegisterWorkerInput {
  name: string
  kind?: 'local' | 'cloud_vm' | 'team_machine' | 'home_server'
  endpoint?: string
  capabilities?: string[]
  cpuPercent?: number
  memoryUsedMb?: number
  memoryTotalMb?: number
}

export interface HeartbeatInput {
  cpuPercent?: number
  memoryUsedMb?: number
  status?: 'online' | 'busy' | 'standby' | 'offline' | 'private'
}

export interface LiteWorkerStatus {
  id: string
  name: string
  kind: string
  status: string
  endpoint: string | null
  cpuPercent: number | null
  memoryUsedMb: number | null
  memoryTotalMb: number | null
  capabilities: string[]
  currentTaskId: string | null
  lastHeartbeatAt: number | null
  createdAt: number
  updatedAt: number
}

// ─── Error ──────────────────────────────────────────────────

export class WorkerLiteServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'WORKER_NOT_FOUND'
      | 'WORKER_ALREADY_EXISTS'
      | 'WORKER_OFFLINE'
      | 'LEASE_NOT_FOUND'
      | 'LEASE_ALREADY_RELEASED'
      | 'LEASE_EXPIRED',
  ) {
    super(message)
    this.name = 'WorkerLiteServiceError'
  }
}

// ─── Worker Registration ────────────────────────────────────

export async function registerWorker(input: RegisterWorkerInput) {
  const now = Date.now()
  const id = newWorkerNodeId()

  const worker = {
    id,
    name: input.name,
    kind: input.kind ?? 'local',
    status: 'online' as const,
    endpoint: input.endpoint ?? null,
    cpuPercent: input.cpuPercent ?? null,
    memoryUsedMb: input.memoryUsedMb ?? null,
    memoryTotalMb: input.memoryTotalMb ?? null,
    capabilities: JSON.stringify(input.capabilities ?? []),
    currentTaskId: null,
    lastHeartbeatAt: now,
    createdAt: now,
    updatedAt: now,
  }

  await db.insert(schema.workerNodes).values(worker)
  return db.select().from(schema.workerNodes).where(eq(schema.workerNodes.id, id)).get()
}

// ─── Heartbeat ──────────────────────────────────────────────

export async function workerHeartbeat(id: string, input: HeartbeatInput) {
  const existing = db
    .select()
    .from(schema.workerNodes)
    .where(eq(schema.workerNodes.id, id))
    .get()

  if (!existing) {
    throw new WorkerLiteServiceError(`Worker not found: ${id}`, 'WORKER_NOT_FOUND')
  }

  const now = Date.now()
  const updates: Record<string, unknown> = {
    lastHeartbeatAt: now,
    updatedAt: now,
  }

  if (input.cpuPercent !== undefined) updates.cpuPercent = input.cpuPercent
  if (input.memoryUsedMb !== undefined) updates.memoryUsedMb = input.memoryUsedMb
  if (input.status !== undefined) updates.status = input.status

  await db
    .update(schema.workerNodes)
    .set(updates)
    .where(eq(schema.workerNodes.id, id))
    .run()

  return getWorker(id)
}

// ─── Worker Query ───────────────────────────────────────────

export async function getWorker(id: string) {
  const worker = db
    .select()
    .from(schema.workerNodes)
    .where(eq(schema.workerNodes.id, id))
    .get()

  if (!worker) {
    throw new WorkerLiteServiceError(`Worker not found: ${id}`, 'WORKER_NOT_FOUND')
  }

  return worker
}

export async function listWorkers() {
  return db
    .select()
    .from(schema.workerNodes)
    .orderBy(desc(schema.workerNodes.updatedAt))
    .all()
}

export async function getWorkerStatus(): Promise<LiteWorkerStatus[]> {
  const workers = await listWorkers()
  return workers.map((w) => ({
    id: w.id,
    name: w.name,
    kind: w.kind,
    status: w.status,
    endpoint: w.endpoint,
    cpuPercent: w.cpuPercent,
    memoryUsedMb: w.memoryUsedMb,
    memoryTotalMb: w.memoryTotalMb,
    capabilities: JSON.parse(w.capabilities),
    currentTaskId: w.currentTaskId,
    lastHeartbeatAt: w.lastHeartbeatAt,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  }))
}

// ─── Task Claim / Release / Renew ───────────────────────────

export async function claimTask(taskId: string, workerId: string, leaseDurationMs: number = 30 * 60 * 1000) {
  const worker = db
    .select()
    .from(schema.workerNodes)
    .where(eq(schema.workerNodes.id, workerId))
    .get()

  if (!worker) {
    throw new WorkerLiteServiceError(`Worker not found: ${workerId}`, 'WORKER_NOT_FOUND')
  }

  if (worker.status === 'offline') {
    throw new WorkerLiteServiceError(
      `Worker ${workerId} is offline and cannot claim tasks`,
      'WORKER_OFFLINE',
    )
  }

  const now = Date.now()
  const leaseId = newWorkerLeaseId()

  // Mark worker as busy
  await db
    .update(schema.workerNodes)
    .set({
      status: 'busy',
      currentTaskId: taskId,
      updatedAt: now,
    })
    .where(eq(schema.workerNodes.id, workerId))
    .run()

  const lease = {
    id: leaseId,
    workerId,
    taskId,
    projectId: '',
    status: 'active' as const,
    acquiredAt: now,
    expiresAt: now + leaseDurationMs,
    releasedAt: null,
    createdAt: now,
  }

  await db.insert(schema.workerLeases).values(lease)

  return db
    .select()
    .from(schema.workerLeases)
    .where(eq(schema.workerLeases.id, leaseId))
    .get()
}

export async function releaseTask(taskId: string) {
  // Find the active lease for this task
  const lease = db
    .select()
    .from(schema.workerLeases)
    .where(
      and(
        eq(schema.workerLeases.taskId, taskId),
        eq(schema.workerLeases.status, 'active'),
      ),
    )
    .get()

  if (!lease) {
    throw new WorkerLiteServiceError(`No active lease found for task: ${taskId}`, 'LEASE_NOT_FOUND')
  }

  const now = Date.now()

  await db
    .update(schema.workerLeases)
    .set({
      status: 'released',
      releasedAt: now,
    })
    .where(eq(schema.workerLeases.id, lease.id))
    .run()

  // Free the worker
  await db
    .update(schema.workerNodes)
    .set({
      status: 'online',
      currentTaskId: null,
      updatedAt: now,
    })
    .where(eq(schema.workerNodes.id, lease.workerId))
    .run()

  return db
    .select()
    .from(schema.workerLeases)
    .where(eq(schema.workerLeases.id, lease.id))
    .get()
}

export async function renewLease(taskId: string, durationMs: number) {
  const lease = db
    .select()
    .from(schema.workerLeases)
    .where(
      and(
        eq(schema.workerLeases.taskId, taskId),
        eq(schema.workerLeases.status, 'active'),
      ),
    )
    .get()

  if (!lease) {
    throw new WorkerLiteServiceError(`No active lease found for task: ${taskId}`, 'LEASE_NOT_FOUND')
  }

  const now = Date.now()

  if (lease.expiresAt && lease.expiresAt < now) {
    throw new WorkerLiteServiceError(`Lease for task ${taskId} has already expired`, 'LEASE_EXPIRED')
  }

  await db
    .update(schema.workerLeases)
    .set({
      expiresAt: now + durationMs,
    })
    .where(eq(schema.workerLeases.id, lease.id))
    .run()

  return db
    .select()
    .from(schema.workerLeases)
    .where(eq(schema.workerLeases.id, lease.id))
    .get()
}

// ─── Recovery ───────────────────────────────────────────────

export async function recoverRuns(): Promise<{ recovered: number; runs: string[] }> {
  const recoverableStates = ['queued', 'running', 'waiting_approval'] as const

  const stuckRuns = db
    .select()
    .from(schema.agentRuns)
    .where(inArray(schema.agentRuns.status, recoverableStates))
    .all()

  const now = Date.now()
  const recovered: string[] = []

  for (const run of stuckRuns) {
    // Mark run as failed so it can be retried
    await db
      .update(schema.agentRuns)
      .set({
        status: 'failed',
        error: `Recovered on restart: run was in '${run.status}' state at startup`,
        finishedAt: now,
      })
      .where(eq(schema.agentRuns.id, run.id))
      .run()

    recovered.push(run.id)
  }

  return { recovered: recovered.length, runs: recovered }
}
