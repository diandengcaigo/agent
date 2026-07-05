import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectMemoryGovernanceRow, ProjectMemoryRow } from '@/db/schema'
import { newId } from '@/server/ids'

export type ProjectMemoryGovernanceStatus = ProjectMemoryGovernanceRow['status']

export class MemoryGovernanceServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'MEMORY_GOVERNANCE_PROJECT_NOT_FOUND'
      | 'MEMORY_GOVERNANCE_MEMORY_NOT_FOUND'
      | 'MEMORY_GOVERNANCE_VERSION_CONFLICT'
      | 'MEMORY_GOVERNANCE_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'MemoryGovernanceServiceError'
  }
}

export interface UpsertMemoryGovernanceInput {
  memoryId: string
  status: ProjectMemoryGovernanceStatus
  reason?: string | null
  revokedBy?: string | null
  expiresAt?: number | null
  expectedVersion?: number
}

export interface ProjectMemoryGovernanceSummary {
  total: number
  active: number
  revoked: number
  expired: number
}

export interface MemoryGovernanceRetrievalItem {
  memory: ProjectMemoryRow
  governance: ProjectMemoryGovernanceRow | null
  status: 'ACTIVE' | 'REVOKED' | 'EXPIRED' | 'UNGOVERNED'
  order: number
  reason: string | null
}

export interface MemoryGovernanceSnapshot {
  projectId: string
  summary: ProjectMemoryGovernanceSummary
  retrievalOrder: MemoryGovernanceRetrievalItem[]
  invalidatedMemoryIds: string[]
  expiringSoonMemoryIds: string[]
  nextStep: string
}

export async function listProjectMemoryGovernance(projectId: string): Promise<ProjectMemoryGovernanceRow[]> {
  return db.query.projectMemoryGovernance.findMany({
    where: eq(schema.projectMemoryGovernance.projectId, projectId),
    orderBy: [desc(schema.projectMemoryGovernance.updatedAt)],
  })
}

export async function upsertProjectMemoryGovernance(
  projectId: string,
  input: UpsertMemoryGovernanceInput,
): Promise<ProjectMemoryGovernanceRow> {
  const normalized = normalizeInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get()
    if (!project) {
      throw new MemoryGovernanceServiceError(`Project not found: ${projectId}`, 'MEMORY_GOVERNANCE_PROJECT_NOT_FOUND')
    }

    const memory = tx.select().from(schema.projectMemories).where(eq(schema.projectMemories.id, normalized.memoryId)).get()
    if (!memory || memory.projectId !== projectId) {
      throw new MemoryGovernanceServiceError(`Memory not found: ${normalized.memoryId}`, 'MEMORY_GOVERNANCE_MEMORY_NOT_FOUND')
    }

    const current = tx
      .select()
      .from(schema.projectMemoryGovernance)
      .where(eq(schema.projectMemoryGovernance.memoryId, normalized.memoryId))
      .get() as ProjectMemoryGovernanceRow | undefined

    if (current && input.expectedVersion !== undefined && input.expectedVersion !== current.version) {
      throw new MemoryGovernanceServiceError('MEMORY_GOVERNANCE_VERSION_CONFLICT', 'MEMORY_GOVERNANCE_VERSION_CONFLICT')
    }

    const row = {
      id: current?.id ?? newId('pmg'),
      projectId,
      memoryId: normalized.memoryId,
      status: normalized.status,
      reason: normalized.reason,
      revokedBy: normalized.revokedBy,
      expiresAt: normalized.expiresAt,
      version: current ? current.version + 1 : 1,
      createdAt: current?.createdAt ?? now,
      updatedAt: now,
    }

    if (current) {
      tx.update(schema.projectMemoryGovernance)
        .set({
          status: row.status,
          reason: row.reason,
          revokedBy: row.revokedBy,
          expiresAt: row.expiresAt,
          version: row.version,
          updatedAt: row.updatedAt,
        })
        .where(eq(schema.projectMemoryGovernance.id, current.id))
        .run()
    } else {
      tx.insert(schema.projectMemoryGovernance).values(row).run()
    }

    return (tx.select().from(schema.projectMemoryGovernance).where(eq(schema.projectMemoryGovernance.id, row.id)).get() ??
      null) as ProjectMemoryGovernanceRow
  })
}

export async function summarizeProjectMemoryGovernance(projectId: string): Promise<ProjectMemoryGovernanceSummary> {
  const rows = await listProjectMemoryGovernance(projectId)
  const now = Date.now()
  const expired = rows.filter((row) => row.expiresAt !== null && row.expiresAt <= now).length
  return {
    total: rows.length,
    active: rows.filter((row) => row.status === 'ACTIVE' && (row.expiresAt === null || row.expiresAt > now)).length,
    revoked: rows.filter((row) => row.status === 'REVOKED').length,
    expired,
  }
}

export async function getProjectMemoryGovernanceSnapshot(projectId: string): Promise<MemoryGovernanceSnapshot> {
  const [memories, governanceRows, summary] = await Promise.all([
    db.query.projectMemories.findMany({
      where: eq(schema.projectMemories.projectId, projectId),
      orderBy: [desc(schema.projectMemories.relevanceScore), desc(schema.projectMemories.updatedAt), desc(schema.projectMemories.createdAt)],
    }),
    listProjectMemoryGovernance(projectId),
    summarizeProjectMemoryGovernance(projectId),
  ])
  const governanceByMemoryId = new Map(governanceRows.map((row) => [row.memoryId, row]))
  const invalidatedMemoryIds = new Set<string>()
  const expiringSoonMemoryIds = new Set<string>()
  const now = Date.now()
  const expiringSoonThreshold = now + 24 * 60 * 60 * 1000

  const retrievalOrder: MemoryGovernanceRetrievalItem[] = memories.map((memory, index) => {
    const governance = governanceByMemoryId.get(memory.id) ?? null
    const status = governance
      ? governance.status
      : 'UNGOVERNED'
    const expired = governance?.expiresAt !== null && governance?.expiresAt !== undefined && governance.expiresAt <= now
    const expiringSoon = governance?.expiresAt !== null && governance?.expiresAt !== undefined && governance.expiresAt > now && governance.expiresAt <= expiringSoonThreshold
    const invalidated = status === 'REVOKED' || expired
    if (invalidated) invalidatedMemoryIds.add(memory.id)
    if (expiringSoon) expiringSoonMemoryIds.add(memory.id)
    return {
      memory,
      governance,
      status: expired ? 'EXPIRED' : status,
      order: index + 1,
      reason: governance
        ? governance.reason ?? (status === 'ACTIVE' ? null : `Memory governance status is ${status.toLowerCase()}`)
        : 'Memory has no governance record',
    }
  })

  const activeCount = retrievalOrder.filter((item) => item.status === 'ACTIVE').length
  return {
    projectId,
    summary,
    retrievalOrder,
    invalidatedMemoryIds: [...invalidatedMemoryIds],
    expiringSoonMemoryIds: [...expiringSoonMemoryIds],
    nextStep: activeCount === 0
      ? 'Create active governance records for the memories that should survive retrieval.'
      : 'Keep governance records current and invalidate revoked or expired memories before retrieval.',
  }
}

function normalizeInput(input: UpsertMemoryGovernanceInput) {
  return {
    memoryId: input.memoryId.trim(),
    status: input.status,
    reason: normalizeOptionalString(input.reason),
    revokedBy: normalizeOptionalString(input.revokedBy),
    expiresAt: input.expiresAt ?? null,
  }
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}
