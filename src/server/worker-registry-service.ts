import { and, desc, eq, isNull } from 'drizzle-orm'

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

// ─── Error ──────────────────────────────────────────────────

export class WorkerRegistryServiceError extends Error {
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
    this.name = 'WorkerRegistryServiceError'
  }
}

// ─── Worker CRUD ────────────────────────────────────────────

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

export async function listWorkers() {
  return db
    .select()
    .from(schema.workerNodes)
    .orderBy(desc(schema.workerNodes.updatedAt))
    .all()
}

export async function getWorker(id: string) {
  const worker = db
    .select()
    .from(schema.workerNodes)
    .where(eq(schema.workerNodes.id, id))
    .get()

  if (!worker) {
    throw new WorkerRegistryServiceError(`Worker not found: ${id}`, 'WORKER_NOT_FOUND')
  }

  return worker
}

export async function workerHeartbeat(id: string, input: HeartbeatInput) {
  const existing = db
    .select()
    .from(schema.workerNodes)
    .where(eq(schema.workerNodes.id, id))
    .get()

  if (!existing) {
    throw new WorkerRegistryServiceError(`Worker not found: ${id}`, 'WORKER_NOT_FOUND')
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

// ─── Leases ─────────────────────────────────────────────────

export async function claimTask(workerId: string, taskId: string, projectId?: string) {
  const worker = db
    .select()
    .from(schema.workerNodes)
    .where(eq(schema.workerNodes.id, workerId))
    .get()

  if (!worker) {
    throw new WorkerRegistryServiceError(`Worker not found: ${workerId}`, 'WORKER_NOT_FOUND')
  }

  if (worker.status === 'offline') {
    throw new WorkerRegistryServiceError(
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
    projectId: projectId ?? '',
    status: 'active' as const,
    acquiredAt: now,
    expiresAt: now + 30 * 60 * 1000, // 30 min default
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

export async function releaseLease(leaseId: string) {
  const lease = db
    .select()
    .from(schema.workerLeases)
    .where(eq(schema.workerLeases.id, leaseId))
    .get()

  if (!lease) {
    throw new WorkerRegistryServiceError(`Lease not found: ${leaseId}`, 'LEASE_NOT_FOUND')
  }

  if (lease.status !== 'active') {
    throw new WorkerRegistryServiceError(
      `Lease ${leaseId} is already ${lease.status}`,
      'LEASE_ALREADY_RELEASED',
    )
  }

  const now = Date.now()

  await db
    .update(schema.workerLeases)
    .set({
      status: 'released',
      releasedAt: now,
    })
    .where(eq(schema.workerLeases.id, leaseId))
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
    .where(eq(schema.workerLeases.id, leaseId))
    .get()
}

export async function listLeases(workerId?: string) {
  if (workerId) {
    return db
      .select()
      .from(schema.workerLeases)
      .where(eq(schema.workerLeases.workerId, workerId))
      .orderBy(desc(schema.workerLeases.createdAt))
      .all()
  }

  return db
    .select()
    .from(schema.workerLeases)
    .orderBy(desc(schema.workerLeases.createdAt))
    .all()
}
