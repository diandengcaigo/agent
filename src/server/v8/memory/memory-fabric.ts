import { newId } from '@/server/ids'
import type { ProjectWorkspaceListItem } from '@/server/project-workspace'

export type MemoryStatus = 'DRAFT' | 'ACTIVE' | 'SUPERSEDED' | 'CONFLICTED' | 'REDACTED' | 'DELETED'
export type MemoryType = 'project-decision' | 'execution-experience' | 'fact' | 'lesson'
export type MemorySensitivity = 'public' | 'org' | 'restricted'
export type MemorySourceType = 'project-observation' | 'task-result' | 'support-bundle' | 'retro'
export type MemoryEntityType = 'project' | 'task' | 'conversation' | 'artifact'
export type MemoryVisibilityRole = 'viewer' | 'member' | 'admin' | 'owner'

export interface MemoryEntity {
  memoryId: string
  entityType: MemoryEntityType
  entityId: string
  relationType: 'origin' | 'evidence' | 'supports'
}

export interface MemoryEmbedding {
  memoryId: string
  embeddingModel: string
  embeddingVersion: string
  vectorRef: string
}

export interface MemoryLineage {
  memoryId: string
  parentVersionId: string | null
  sourceRefs: string[]
  transformation: string
  createdAt: string
}

export interface MemoryAccessPolicy {
  memoryId: string
  visibility: 'public' | 'org' | 'restricted'
  allowedRoles: MemoryVisibilityRole[]
  retentionPolicy: string
  deletionPolicy: string
}

export interface MemoryRecord {
  id: string
  organizationId: string
  memoryType: MemoryType
  title: string
  content: string
  sourceType: MemorySourceType
  sourceId: string
  sourceEvidenceRefs: string[]
  version: number
  status: MemoryStatus
  sensitivity: MemorySensitivity
  createdBy: string
  createdAt: string
  updatedAt: string
  entityRefs: MemoryEntity[]
  embedding: MemoryEmbedding
  lineage: MemoryLineage[]
  accessPolicy: MemoryAccessPolicy
}

export interface MemoryWriteInput {
  organizationId: string
  memoryType: MemoryType
  title: string
  content: string
  sourceType: MemorySourceType
  sourceId: string
  sourceEvidenceRefs: string[]
  createdBy: string
  sensitivity?: MemorySensitivity
  allowedRoles?: MemoryVisibilityRole[]
  entityRefs?: Omit<MemoryEntity, 'memoryId'>[]
}

export interface MemoryRevisionInput {
  title?: string
  content?: string
  sourceEvidenceRefs?: string[]
  transformation: string
  createdBy: string
}

export interface MemorySearchInput {
  organizationId: string
  query?: string
  role: MemoryVisibilityRole
  limit?: number
}

export interface MemoryResolutionInput {
  createdBy: string
  decision: 'keep-current' | 'supersede-current'
  reason: string
}

export interface MemoryFabricSnapshot {
  organizationId: string
  query: string
  role: MemoryVisibilityRole
  totalMemories: number
  activeMemories: number
  records: MemoryRecord[]
  searchResults: MemoryRecord[]
  seededFromProjects: number
  liveSignals: {
    projectCount: number
    decisionCount: number
    experienceCount: number
    blockedTaskCount: number
  }
}

interface MemoryStore {
  records: Map<string, MemoryRecord>
  lineageByMemoryId: Map<string, MemoryLineage[]>
  auditTrail: Array<{ memoryId: string; action: string; actor: string; at: string }>
}

const storeByOrg = new Map<string, MemoryStore>()

export function buildMemorySnapshot(
  organizationId: string,
  role: MemoryVisibilityRole,
  query = '',
  projects: ProjectWorkspaceListItem[] = [],
): MemoryFabricSnapshot {
  const seededFromProjects = seedMemoryFromProjects(organizationId, projects)
  const records = listRecords(organizationId, role)
  const searchResults = searchMemories({ organizationId, role, query, limit: 12 })
  const liveSignals = summarizeProjects(projects, records)

  return {
    organizationId,
    query,
    role,
    totalMemories: records.length,
    activeMemories: records.filter((record) => record.status === 'ACTIVE').length,
    records,
    searchResults,
    seededFromProjects,
    liveSignals,
  }
}

export function listRecords(organizationId: string, role: MemoryVisibilityRole): MemoryRecord[] {
  const store = getStore(organizationId)
  return [...store.records.values()]
    .filter((record) => canAccess(record, role))
    .filter((record) => record.status !== 'DELETED')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function getMemoryRecord(organizationId: string, memoryId: string, role: MemoryVisibilityRole): MemoryRecord | null {
  const store = getStore(organizationId)
  const record = store.records.get(memoryId)
  if (!record || !canAccess(record, role)) return null
  return record
}

export function searchMemories(input: MemorySearchInput): MemoryRecord[] {
  const queryTokens = tokenize(input.query ?? '')
  const records = listRecords(input.organizationId, input.role)
  if (queryTokens.length === 0) {
    return records.slice(0, input.limit ?? 12)
  }

  const scored = records
    .map((record) => ({
      record,
      score: scoreRecord(record, queryTokens),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || b.record.updatedAt.localeCompare(a.record.updatedAt))

  return scored.slice(0, input.limit ?? 12).map((item) => item.record)
}

export function createMemory(input: MemoryWriteInput): MemoryRecord {
  const store = getStore(input.organizationId)
  const now = new Date().toISOString()
  const id = newId('mem')
  const lineage: MemoryLineage[] = [
    {
      memoryId: id,
      parentVersionId: null,
      sourceRefs: input.sourceEvidenceRefs,
      transformation: 'initial write',
      createdAt: now,
    },
  ]

  const record: MemoryRecord = {
    id,
    organizationId: input.organizationId,
    memoryType: input.memoryType,
    title: input.title,
    content: input.content,
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    sourceEvidenceRefs: input.sourceEvidenceRefs,
    version: 1,
    status: 'ACTIVE',
    sensitivity: input.sensitivity ?? 'org',
    createdBy: input.createdBy,
    createdAt: now,
    updatedAt: now,
    entityRefs: (input.entityRefs ?? []).map((entity) => ({ ...entity, memoryId: id })),
    embedding: {
      memoryId: id,
      embeddingModel: 'text-embedding-3-small',
      embeddingVersion: 'poc-v1',
      vectorRef: `memory://${input.organizationId}/${id}/v1`,
    },
    lineage,
    accessPolicy: {
      memoryId: id,
      visibility: input.sensitivity === 'public' ? 'public' : 'org',
      allowedRoles: input.allowedRoles ?? defaultAllowedRoles(input.sensitivity ?? 'org'),
      retentionPolicy: 'retain-until-superseded',
      deletionPolicy: 'soft-delete-with-lineage',
    },
  }

  store.records.set(id, record)
  store.lineageByMemoryId.set(id, lineage)
  store.auditTrail.push({ memoryId: id, action: 'create', actor: input.createdBy, at: now })
  return record
}

export function reviseMemory(
  organizationId: string,
  memoryId: string,
  input: MemoryRevisionInput,
  role: MemoryVisibilityRole,
): MemoryRecord {
  const store = getStore(organizationId)
  const current = requireAccessibleRecord(store, organizationId, memoryId, role)
  const now = new Date().toISOString()
  const previousVersion = current.version
  const updated: MemoryRecord = {
    ...current,
    title: input.title ?? current.title,
    content: input.content ?? current.content,
    sourceEvidenceRefs: input.sourceEvidenceRefs ?? current.sourceEvidenceRefs,
    version: current.version + 1,
    status: 'ACTIVE',
    updatedAt: now,
    embedding: {
      ...current.embedding,
      vectorRef: `memory://${organizationId}/${memoryId}/v${current.version + 1}`,
    },
    lineage: [
      ...current.lineage,
      {
        memoryId,
        parentVersionId: `${memoryId}-v${previousVersion}`,
        sourceRefs: input.sourceEvidenceRefs ?? current.sourceEvidenceRefs,
        transformation: input.transformation,
        createdAt: now,
      },
    ],
  }

  store.records.set(memoryId, updated)
  store.lineageByMemoryId.set(memoryId, updated.lineage)
  store.auditTrail.push({ memoryId, action: 'revise', actor: input.createdBy, at: now })
  return updated
}

export function resolveConflict(
  organizationId: string,
  memoryId: string,
  input: MemoryResolutionInput,
  role: MemoryVisibilityRole,
): MemoryRecord {
  const store = getStore(organizationId)
  const current = requireAccessibleRecord(store, organizationId, memoryId, role)
  const now = new Date().toISOString()
  const nextStatus = input.decision === 'keep-current' ? 'ACTIVE' : 'SUPERSEDED'
  const updated: MemoryRecord = {
    ...current,
    status: nextStatus,
    updatedAt: now,
    lineage: [
      ...current.lineage,
      {
        memoryId,
        parentVersionId: `${memoryId}-v${current.version}`,
        sourceRefs: current.sourceEvidenceRefs,
        transformation: `conflict resolution: ${input.reason}`,
        createdAt: now,
      },
    ],
  }

  store.records.set(memoryId, updated)
  store.lineageByMemoryId.set(memoryId, updated.lineage)
  store.auditTrail.push({ memoryId, action: 'resolve-conflict', actor: input.createdBy, at: now })
  return updated
}

export function deleteMemory(
  organizationId: string,
  memoryId: string,
  role: MemoryVisibilityRole,
  actor: string,
): MemoryRecord {
  const store = getStore(organizationId)
  const current = requireAccessibleRecord(store, organizationId, memoryId, role)
  const now = new Date().toISOString()
  const updated: MemoryRecord = {
    ...current,
    status: 'DELETED',
    updatedAt: now,
    lineage: [
      ...current.lineage,
      {
        memoryId,
        parentVersionId: `${memoryId}-v${current.version}`,
        sourceRefs: current.sourceEvidenceRefs,
        transformation: 'soft delete',
        createdAt: now,
      },
    ],
  }

  store.records.set(memoryId, updated)
  store.lineageByMemoryId.set(memoryId, updated.lineage)
  store.auditTrail.push({ memoryId, action: 'delete', actor, at: now })
  return updated
}

export function getMemoryLineage(
  organizationId: string,
  memoryId: string,
  role: MemoryVisibilityRole,
): MemoryLineage[] {
  const record = getMemoryRecord(organizationId, memoryId, role)
  if (!record) return []
  return getStore(organizationId).lineageByMemoryId.get(memoryId) ?? []
}

export function seedMemoryFromProjects(
  organizationId: string,
  projects: ProjectWorkspaceListItem[],
): number {
  const store = getStore(organizationId)
  if (store.records.size > 0) return 0

  let seeded = 0
  for (const project of projects.slice(0, 4)) {
    const decision = createMemory({
      organizationId,
      memoryType: 'project-decision',
      title: `${project.project.name} decision memory`,
      content: `Project ${project.project.name} maps goal "${project.project.goal}" to a controlled memory record for org-scoped retrieval.`,
      sourceType: 'project-observation',
      sourceId: project.project.id,
      sourceEvidenceRefs: [`project:${project.project.id}`],
      createdBy: project.project.ownerId,
      entityRefs: [
        { entityType: 'project', entityId: project.project.id, relationType: 'origin' },
      ],
    })
    const experience = createMemory({
      organizationId,
      memoryType: 'execution-experience',
      title: `${project.project.name} execution experience`,
      content: `Execution experience for ${project.project.name}: tasks=${project.taskCount}, blocked=${project.blockedTaskCount}, approvals=${project.pendingApprovalCount}.`,
      sourceType: 'task-result',
      sourceId: project.project.id,
      sourceEvidenceRefs: [`project:${project.project.id}`, `tasks:${project.taskCount}`],
      createdBy: project.project.ownerId,
      entityRefs: [
        { entityType: 'project', entityId: project.project.id, relationType: 'supports' },
      ],
      allowedRoles: ['member', 'admin', 'owner'],
    })
    void decision
    void experience
    seeded += 2
  }

  return seeded
}

export function resetMemoryFabric(): void {
  storeByOrg.clear()
}

function getStore(organizationId: string): MemoryStore {
  const existing = storeByOrg.get(organizationId)
  if (existing) return existing

  const store: MemoryStore = {
    records: new Map(),
    lineageByMemoryId: new Map(),
    auditTrail: [],
  }
  storeByOrg.set(organizationId, store)
  return store
}

function requireAccessibleRecord(
  store: MemoryStore,
  organizationId: string,
  memoryId: string,
  role: MemoryVisibilityRole,
): MemoryRecord {
  const record = store.records.get(memoryId)
  if (!record) {
    throw new Error(`Memory record not found: ${memoryId}`)
  }
  if (record.organizationId !== organizationId) {
    throw new Error(`Memory record ${memoryId} does not belong to organization ${organizationId}`)
  }
  if (!canAccess(record, role)) {
    throw new Error(`Role ${role} cannot access memory record ${memoryId}`)
  }
  return record
}

function canAccess(record: MemoryRecord, role: MemoryVisibilityRole): boolean {
  if (record.status === 'DELETED') return false
  if (record.accessPolicy.visibility === 'public') return true
  return record.accessPolicy.allowedRoles.includes(role)
}

function defaultAllowedRoles(sensitivity: MemorySensitivity): MemoryVisibilityRole[] {
  switch (sensitivity) {
    case 'public':
      return ['viewer', 'member', 'admin', 'owner']
    case 'restricted':
      return ['admin', 'owner']
    case 'org':
    default:
      return ['member', 'admin', 'owner']
  }
}

function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[\s,，。！？、]+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2)
}

function scoreRecord(record: MemoryRecord, tokens: string[]): number {
  const haystack = [
    record.title,
    record.content,
    record.memoryType,
    record.sourceType,
    record.sourceEvidenceRefs.join(' '),
  ]
    .join(' ')
    .toLowerCase()

  return tokens.reduce((score, token) => score + (haystack.includes(token) ? 1 : 0), 0)
}

function summarizeProjects(
  projects: ProjectWorkspaceListItem[],
  records: MemoryRecord[],
): MemoryFabricSnapshot['liveSignals'] {
  return {
    projectCount: projects.length,
    decisionCount: records.filter((record) => record.memoryType === 'project-decision').length,
    experienceCount: records.filter((record) => record.memoryType === 'execution-experience').length,
    blockedTaskCount: projects.reduce((sum, project) => sum + project.blockedTaskCount, 0),
  }
}
