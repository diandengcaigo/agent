import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { WorkerNodeRow } from '@/db/schema'

import { AppError } from './app-error'

export type PaacWorkerNodeStatus = WorkerNodeRow['status']

export interface PaacWorkerRegistrySummary {
  total: number
  online: number
  busy: number
  standby: number
  offline: number
  stale: number
  status: 'pass' | 'warn'
  current: string
  controls: string[]
  evidence: string[]
  workerIds: string[]
  staleWorkerIds: string[]
}

export interface PaacWorkerRegistrySnapshot {
  workers: WorkerNodeRow[]
  summary: PaacWorkerRegistrySummary
}

export interface RegisterPaacWorkerInput {
  id: string
  name: string
  status?: PaacWorkerNodeStatus
  capabilityTags?: string[]
  leaseOwner?: string | null
  notes?: string | null
}

export interface HeartbeatPaacWorkerInput {
  status?: PaacWorkerNodeStatus
  capabilityTags?: string[]
  leaseOwner?: string | null
  notes?: string | null
}

export interface UpdatePaacWorkerStatusInput {
  status?: PaacWorkerNodeStatus
  leaseOwner?: string | null
  notes?: string | null
}

export class PaacWorkerRegistryError extends AppError {}

const STALE_AFTER_MS = 2 * 60_000

export async function getPaacWorkerRegistrySnapshot(): Promise<PaacWorkerRegistrySnapshot> {
  const workers = await db.query.workerNodes.findMany({
    orderBy: [desc(schema.workerNodes.updatedAt)],
  })
  return { workers, summary: buildSummary(workers) }
}

export async function registerPaacWorkerNode(input: RegisterPaacWorkerInput): Promise<WorkerNodeRow> {
  const normalized = normalizeRegisterInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const existingById = tx.select().from(schema.workerNodes).where(eq(schema.workerNodes.id, normalized.id)).get()
    const existingByName = tx
      .select()
      .from(schema.workerNodes)
      .where(eq(schema.workerNodes.name, normalized.name))
      .get()

    if (existingByName && existingByName.id !== normalized.id) {
      throw new PaacWorkerRegistryError(`Worker name already exists: ${normalized.name}`, 'PAAC_WORKER_CONFLICT', 409)
    }

    const patch = {
      name: normalized.name,
      status: normalized.status,
      capabilityTags: normalized.capabilityTags,
      leaseOwner: normalized.leaseOwner,
      heartbeatAt: now,
      notes: normalized.notes,
      updatedAt: now,
    }

    if (existingById) {
      tx.update(schema.workerNodes).set(patch).where(eq(schema.workerNodes.id, normalized.id)).run()
    } else {
      tx.insert(schema.workerNodes)
        .values({
          id: normalized.id,
          ...patch,
          createdAt: now,
        })
        .run()
    }

    const worker = tx.select().from(schema.workerNodes).where(eq(schema.workerNodes.id, normalized.id)).get()
    if (!worker) {
      throw new PaacWorkerRegistryError(`Worker not found after register: ${normalized.id}`, 'PAAC_WORKER_NOT_FOUND', 404)
    }
    return worker
  })
}

export async function heartbeatPaacWorkerNode(
  workerId: string,
  input: HeartbeatPaacWorkerInput = {},
): Promise<WorkerNodeRow> {
  const normalizedId = normalizeRequired(workerId, 'workerId')
  const now = Date.now()
  return updateWorkerNode(normalizedId, {
    status: input.status,
    leaseOwner: input.leaseOwner,
    notes: input.notes,
  }, input.capabilityTags, now)
}

export async function updatePaacWorkerNode(
  workerId: string,
  input: UpdatePaacWorkerStatusInput = {},
): Promise<WorkerNodeRow> {
  return updateWorkerNode(normalizeRequired(workerId, 'workerId'), input)
}

export async function getPaacWorkerNode(workerId: string): Promise<WorkerNodeRow | null> {
  const normalizedId = normalizeRequired(workerId, 'workerId')
  return (
    (await db.query.workerNodes.findFirst({
      where: eq(schema.workerNodes.id, normalizedId),
    })) ?? null
  )
}

function buildSummary(workers: WorkerNodeRow[]): PaacWorkerRegistrySummary {
  const now = Date.now()
  const staleThreshold = now - STALE_AFTER_MS
  const counts = { online: 0, busy: 0, standby: 0, offline: 0 }
  const summary: PaacWorkerRegistrySummary = {
    total: workers.length,
    online: 0,
    busy: 0,
    standby: 0,
    offline: 0,
    stale: 0,
    status: 'warn',
    current: 'No registered workers yet.',
    controls: [
      'Register worker nodes with capability tags before routing tasks.',
      'Send heartbeat updates to keep node status fresh.',
      'Mark busy workers during task claim and standby workers when idle.',
    ],
    evidence: [
      'src/server/paac-worker-registry.ts',
      'src/app/api/paac/workers/route.ts',
      'src/app/api/paac/workers/[id]/heartbeat/route.ts',
      'src/db/schema.ts',
      'src/db/bootstrap.ts',
    ],
    workerIds: workers.map((worker) => worker.id),
    staleWorkerIds: [],
  }

  for (const worker of workers) {
    counts[worker.status] += 1
    if (worker.heartbeatAt <= staleThreshold && worker.status !== 'offline') {
      summary.stale += 1
      summary.staleWorkerIds.push(worker.id)
    }
  }

  summary.online = counts.online
  summary.busy = counts.busy
  summary.standby = counts.standby
  summary.offline = counts.offline
  summary.status = summary.total > 0 && summary.stale === 0 ? 'pass' : 'warn'
  summary.current =
    summary.total === 0
      ? 'No registered workers yet.'
      : `${summary.total} worker(s): ${summary.online} online, ${summary.busy} busy, ${summary.standby} standby, ${summary.offline} offline${summary.stale > 0 ? `, ${summary.stale} stale` : ''}.`

  return summary
}

async function requireWorker(workerId: string): Promise<WorkerNodeRow> {
  const worker = await db.query.workerNodes.findFirst({
    where: eq(schema.workerNodes.id, workerId),
  })
  if (!worker) {
    throw new PaacWorkerRegistryError(`Worker not found: ${workerId}`, 'PAAC_WORKER_NOT_FOUND', 404)
  }
  return worker
}

async function updateWorkerNode(
  workerId: string,
  input: UpdatePaacWorkerStatusInput,
  capabilityTags?: string[],
  heartbeatAt?: number,
): Promise<WorkerNodeRow> {
  const current = await db.query.workerNodes.findFirst({
    where: eq(schema.workerNodes.id, workerId),
  })
  if (!current) {
    throw new PaacWorkerRegistryError(`Worker not found: ${workerId}`, 'PAAC_WORKER_NOT_FOUND', 404)
  }

  const now = heartbeatAt ?? Date.now()
  const nextStatus = input.status ?? current.status
  await db
    .update(schema.workerNodes)
    .set({
      status: nextStatus,
      capabilityTags: capabilityTags ?? current.capabilityTags,
      leaseOwner: input.leaseOwner ?? current.leaseOwner,
      heartbeatAt: now,
      notes: input.notes ?? current.notes,
      updatedAt: now,
    })
    .where(eq(schema.workerNodes.id, workerId))

  return requireWorker(workerId)
}

function normalizeRegisterInput(input: RegisterPaacWorkerInput) {
  return {
    id: normalizeRequired(input.id, 'id'),
    name: normalizeRequired(input.name, 'name'),
    status: input.status ?? 'standby',
    capabilityTags: normalizeTags(input.capabilityTags),
    leaseOwner: normalizeOptionalString(input.leaseOwner),
    notes: normalizeOptionalString(input.notes),
  }
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    throw new PaacWorkerRegistryError(`${field} is required`, 'PAAC_WORKER_INVALID_INPUT', 400)
  }
  return trimmed
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function normalizeTags(tags: string[] | undefined): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const tag of tags ?? []) {
    const normalized = tag.trim()
    if (!normalized || seen.has(normalized)) continue
    seen.add(normalized)
    out.push(normalized)
  }
  return out
}
