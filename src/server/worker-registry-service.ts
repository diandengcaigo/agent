import { desc, eq } from 'drizzle-orm'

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

// ─── PATCH worker ─────────────────────────────────────────────

export async function updateWorker(
  id: string,
  input: Partial<{
    name: string
    kind: 'local' | 'cloud_vm' | 'team_machine' | 'home_server'
    status: 'online' | 'busy' | 'standby' | 'offline' | 'private'
    endpoint: string | null
    cpuPercent: number
    memoryUsedMb: number
    memoryTotalMb: number
    capabilities: string[]
    currentTaskId: string | null
  }>,
) {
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
    updatedAt: now,
  }

  if (input.name !== undefined) updates.name = input.name
  if (input.kind !== undefined) updates.kind = input.kind
  if (input.status !== undefined) updates.status = input.status
  if (input.endpoint !== undefined) updates.endpoint = input.endpoint
  if (input.cpuPercent !== undefined) updates.cpuPercent = input.cpuPercent
  if (input.memoryUsedMb !== undefined) updates.memoryUsedMb = input.memoryUsedMb
  if (input.memoryTotalMb !== undefined) updates.memoryTotalMb = input.memoryTotalMb
  if (input.capabilities !== undefined) updates.capabilities = JSON.stringify(input.capabilities)
  if (input.currentTaskId !== undefined) updates.currentTaskId = input.currentTaskId

  await db
    .update(schema.workerNodes)
    .set(updates)
    .where(eq(schema.workerNodes.id, id))
    .run()

  return getWorker(id)
}

// ─── DELETE worker ────────────────────────────────────────────

export async function deleteWorker(id: string) {
  const existing = db
    .select()
    .from(schema.workerNodes)
    .where(eq(schema.workerNodes.id, id))
    .get()

  if (!existing) {
    throw new WorkerRegistryServiceError(`Worker not found: ${id}`, 'WORKER_NOT_FOUND')
  }

  // Release any active leases first
  const activeLeases = db
    .select()
    .from(schema.workerLeases)
    .where(eq(schema.workerLeases.workerId, id))
    .all()

  for (const lease of activeLeases) {
    if (lease.status === 'active') {
      await db
        .update(schema.workerLeases)
        .set({ status: 'released', releasedAt: Date.now() })
        .where(eq(schema.workerLeases.id, lease.id))
        .run()
    }
  }

  // Delete worker leases
  await db
    .delete(schema.workerLeases)
    .where(eq(schema.workerLeases.workerId, id))
    .run()

  // Delete the worker
  await db
    .delete(schema.workerNodes)
    .where(eq(schema.workerNodes.id, id))
    .run()

  return { deleted: true, id }
}

// ─── Deregister worker ────────────────────────────────────────

export async function deregisterWorker(id: string) {
  const existing = db
    .select()
    .from(schema.workerNodes)
    .where(eq(schema.workerNodes.id, id))
    .get()

  if (!existing) {
    throw new WorkerRegistryServiceError(`Worker not found: ${id}`, 'WORKER_NOT_FOUND')
  }

  const now = Date.now()

  // Release all active leases
  const activeLeases = db
    .select()
    .from(schema.workerLeases)
    .where(eq(schema.workerLeases.workerId, id))
    .all()

  for (const lease of activeLeases) {
    if (lease.status === 'active') {
      await db
        .update(schema.workerLeases)
        .set({ status: 'released', releasedAt: now })
        .where(eq(schema.workerLeases.id, lease.id))
        .run()
    }
  }

  // Mark worker as offline
  await db
    .update(schema.workerNodes)
    .set({
      status: 'offline',
      currentTaskId: null,
      updatedAt: now,
    })
    .where(eq(schema.workerNodes.id, id))
    .run()

  return getWorker(id)
}

// ─── Renew lease ──────────────────────────────────────────────

export async function renewLease(leaseId: string, durationMs: number) {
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
      `Lease ${leaseId} is ${lease.status}, cannot renew`,
      lease.status === 'released' ? 'LEASE_ALREADY_RELEASED' : 'LEASE_EXPIRED',
    )
  }

  const now = Date.now()
  const expiresAt = now + durationMs

  await db
    .update(schema.workerLeases)
    .set({ expiresAt, acquiredAt: now })
    .where(eq(schema.workerLeases.id, leaseId))
    .run()

  return db
    .select()
    .from(schema.workerLeases)
    .where(eq(schema.workerLeases.id, leaseId))
    .get()
}

// ─── Worker summary ───────────────────────────────────────────

export async function getWorkerSummary() {
  const allWorkers = await listWorkers()

  const total = allWorkers.length
  const online = allWorkers.filter((w) => w.status === 'online').length
  const busy = allWorkers.filter((w) => w.status === 'busy').length
  const standby = allWorkers.filter((w) => w.status === 'standby').length
  const offline = allWorkers.filter((w) => w.status === 'offline').length
  const private_ = allWorkers.filter((w) => w.status === 'private').length

  const allLeases = await listLeases()
  const activeLeases = allLeases.filter((l) => l.status === 'active').length

  return {
    total,
    online,
    busy,
    standby,
    offline,
    private: private_,
    leases: activeLeases,
  }
}
