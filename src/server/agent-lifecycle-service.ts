import { and, desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { newId } from './ids'

export type AgentLifecycleSubjectType = 'definition' | 'version' | 'instance' | 'team'
export type AgentLifecycleStatus = 'draft' | 'active' | 'draining' | 'terminated' | 'retired'

export interface CreateAgentLifecycleSubjectInput {
  subjectType: AgentLifecycleSubjectType
  name: string
  description?: string
  ownerId: string
  parentId?: string | null
  status?: AgentLifecycleStatus
  stateTransferBundle?: Record<string, unknown>
}

export interface TransitionAgentLifecycleSubjectInput {
  subjectId: string
  nextStatus: AgentLifecycleStatus
  actorId: string
  reason?: string
  stateTransferBundle?: Record<string, unknown>
}

export interface ReplaceAgentLifecycleSubjectInput {
  subjectId: string
  replacementName: string
  actorId: string
  reason?: string
  replacementOwnerId?: string
  activateReplacement?: boolean
  stateTransferBundle?: Record<string, unknown>
}

export async function listAgentLifecycleSubjects(subjectType?: AgentLifecycleSubjectType) {
  return db.query.agentLifecycleSubjects.findMany({
    where: subjectType ? eq(schema.agentLifecycleSubjects.subjectType, subjectType) : undefined,
    orderBy: [desc(schema.agentLifecycleSubjects.updatedAt)],
  })
}

export async function listAgentLifecycleEvents(subjectId?: string) {
  return db.query.agentLifecycleEvents.findMany({
    where: subjectId ? eq(schema.agentLifecycleEvents.subjectId, subjectId) : undefined,
    orderBy: [desc(schema.agentLifecycleEvents.eventOrdinal)],
  })
}

export async function createAgentLifecycleSubject(input: CreateAgentLifecycleSubjectInput) {
  const id = newId('alc')
  const now = Date.now()
  const row = {
    id,
    subjectType: input.subjectType,
    name: input.name.trim(),
    description: input.description?.trim() || '',
    parentId: input.parentId?.trim() || null,
    ownerId: input.ownerId.trim(),
    status: input.status ?? defaultStatusForType(input.subjectType),
    currentVersion: 1,
    stateTransferBundle: input.stateTransferBundle ?? {},
    createdAt: now,
    updatedAt: now,
  }

  db.transaction((tx) => {
    tx.insert(schema.agentLifecycleSubjects).values(row).run()
    tx.insert(schema.agentLifecycleEvents).values({
      id: newId('alv'),
      subjectId: id,
      subjectType: input.subjectType,
      eventType: 'created',
      fromStatus: null,
      toStatus: row.status,
      actorId: input.ownerId.trim(),
      reason: 'subject created',
      evidence: [],
      stateTransferBundle: row.stateTransferBundle,
      createdAt: now,
    }).run()
  })

  return requireAgentLifecycleSubject(id)
}

export async function transitionAgentLifecycleSubject(input: TransitionAgentLifecycleSubjectInput) {
  const current = await requireAgentLifecycleSubject(input.subjectId)
  const now = Date.now()
  const bundle = input.stateTransferBundle ?? current.stateTransferBundle ?? {}

  db.transaction((tx) => {
    tx
      .update(schema.agentLifecycleSubjects)
      .set({
        status: input.nextStatus,
        stateTransferBundle: bundle,
        updatedAt: now,
        currentVersion: current.currentVersion + 1,
      })
      .where(eq(schema.agentLifecycleSubjects.id, input.subjectId))
      .run()

    tx.insert(schema.agentLifecycleEvents).values({
      id: newId('alv'),
      subjectId: input.subjectId,
      subjectType: current.subjectType,
      eventType: transitionEventType(current.status, input.nextStatus),
      fromStatus: current.status,
      toStatus: input.nextStatus,
      actorId: input.actorId.trim(),
      reason: input.reason?.trim() || null,
      evidence: [],
      stateTransferBundle: bundle,
      createdAt: now,
    }).run()
  })

  return requireAgentLifecycleSubject(input.subjectId)
}

export async function replaceAgentLifecycleSubject(input: ReplaceAgentLifecycleSubjectInput) {
  const current = await requireAgentLifecycleSubject(input.subjectId)
  const now = Date.now()
  const replacementStatus: AgentLifecycleStatus = input.activateReplacement === false ? 'draft' : 'active'
  const bundle = buildStateTransferBundle(current, {
    reason: input.reason?.trim() || `replacement for ${current.name}`,
    replacementName: input.replacementName.trim(),
    replacementOwnerId: input.replacementOwnerId?.trim() || current.ownerId,
    replacementStatus,
    upstreamBundle: input.stateTransferBundle ?? current.stateTransferBundle ?? {},
    sourceStatus: current.status,
  })
  const replacementId = newId('alc')
  const replacementOwnerId = input.replacementOwnerId?.trim() || current.ownerId

  db.transaction((tx) => {
    tx
      .update(schema.agentLifecycleSubjects)
      .set({
        status: 'draining',
        stateTransferBundle: bundle,
        updatedAt: now,
        currentVersion: current.currentVersion + 1,
      })
      .where(eq(schema.agentLifecycleSubjects.id, input.subjectId))
      .run()

    tx
      .insert(schema.agentLifecycleSubjects)
      .values({
        id: replacementId,
        subjectType: current.subjectType,
        name: input.replacementName.trim(),
        description: `${current.description || current.name} replacement`,
        parentId: current.id,
        ownerId: replacementOwnerId,
        status: replacementStatus,
        currentVersion: 1,
        stateTransferBundle: bundle,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    tx
      .insert(schema.agentLifecycleEvents)
      .values({
        id: newId('alv'),
        subjectId: input.subjectId,
        subjectType: current.subjectType,
        eventType: 'replace_requested',
        fromStatus: current.status,
        toStatus: 'draining',
        actorId: input.actorId.trim(),
        reason: input.reason?.trim() || null,
        evidence: [],
        stateTransferBundle: bundle,
        createdAt: now,
      })
      .run()

    tx
      .insert(schema.agentLifecycleEvents)
      .values({
        id: newId('alv'),
        subjectId: replacementId,
        subjectType: current.subjectType,
        eventType: 'replacement_created',
        fromStatus: null,
        toStatus: replacementStatus,
        actorId: input.actorId.trim(),
        reason: input.reason?.trim() || `replaces ${current.id}`,
        evidence: [],
        stateTransferBundle: bundle,
        createdAt: now,
      })
      .run()
  })

  const [source, replacement] = await Promise.all([
    requireAgentLifecycleSubject(input.subjectId),
    requireAgentLifecycleSubject(replacementId),
  ])
  return { source, replacement, stateTransferBundle: bundle }
}

export async function getAgentLifecycleSummary(subjectType?: AgentLifecycleSubjectType) {
  const [subjects, events] = await Promise.all([listAgentLifecycleSubjects(subjectType), listAgentLifecycleEvents()])
  const byType = {
    definition: 0,
    version: 0,
    instance: 0,
    team: 0,
  } satisfies Record<AgentLifecycleSubjectType, number>
  const byStatus = {
    draft: 0,
    active: 0,
    draining: 0,
    terminated: 0,
    retired: 0,
  } satisfies Record<AgentLifecycleStatus, number>

  for (const subject of subjects) {
    byType[subject.subjectType as AgentLifecycleSubjectType] += 1
    byStatus[subject.status as AgentLifecycleStatus] += 1
  }

  return {
    subjects,
    events,
    totals: {
      subjects: subjects.length,
      events: events.length,
      byType,
      byStatus,
    },
  }
}

function defaultStatusForType(subjectType: AgentLifecycleSubjectType): AgentLifecycleStatus {
  if (subjectType === 'instance') return 'draft'
  if (subjectType === 'version') return 'active'
  return 'draft'
}

function transitionEventType(fromStatus: AgentLifecycleStatus, toStatus: AgentLifecycleStatus): string {
  if (fromStatus === 'draft' && toStatus === 'active') return 'published'
  if (toStatus === 'draining') return 'drain_requested'
  if (toStatus === 'terminated') return 'terminated'
  if (toStatus === 'retired') return 'retired'
  return 'transitioned'
}

function buildStateTransferBundle(
  current: Awaited<ReturnType<typeof requireAgentLifecycleSubject>>,
  input: {
    reason: string
    replacementName: string
    replacementOwnerId: string
    replacementStatus: AgentLifecycleStatus
    upstreamBundle: Record<string, unknown>
    sourceStatus: AgentLifecycleStatus
  },
): Record<string, unknown> {
  return {
    kind: 'agent_lifecycle_state_transfer',
    reason: input.reason,
    sourceSubject: {
      id: current.id,
      subjectType: current.subjectType,
      name: current.name,
      status: input.sourceStatus,
      ownerId: current.ownerId,
      parentId: current.parentId,
      currentVersion: current.currentVersion,
    },
    replacementSubject: {
      name: input.replacementName,
      ownerId: input.replacementOwnerId,
      status: input.replacementStatus,
    },
    upstreamBundle: input.upstreamBundle,
    generatedAt: Date.now(),
  }
}

async function requireAgentLifecycleSubject(id: string) {
  const subject = await db.query.agentLifecycleSubjects.findFirst({
    where: eq(schema.agentLifecycleSubjects.id, id),
  })
  if (!subject) throw new Error(`Agent lifecycle subject not found: ${id}`)
  return subject
}
