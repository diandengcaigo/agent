import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectApprovalRow } from '@/db/schema'
import { newProjectApprovalId } from '@/server/ids'
import { recordAuditEvent } from '@/server/audit-service'

export type ProjectApprovalStatus = ProjectApprovalRow['status']
export type ProjectApprovalRiskLevel = ProjectApprovalRow['riskLevel']

export class PaacApprovalServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'PAAC_APPROVAL_NOT_FOUND'
      | 'PAAC_APPROVAL_PROJECT_NOT_FOUND'
      | 'PAAC_APPROVAL_VERSION_CONFLICT'
      | 'PAAC_APPROVAL_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'PaacApprovalServiceError'
  }
}

export interface CreateProjectApprovalInput {
  projectId: string
  taskId?: string | null
  riskLevel: ProjectApprovalRiskLevel
  request: Record<string, unknown>
}

export interface ResolveProjectApprovalInput {
  expectedVersion: number
  status: Extract<ProjectApprovalStatus, 'APPROVED' | 'REJECTED' | 'CANCELLED'>
  resolvedBy: string
  decisionReason?: string | null
}

export interface ExecuteApprovalInput {
  expectedVersion: number
  executedBy: string
}

export interface ExpireApprovalInput {
  expectedVersion: number
  reason?: string | null
}

export async function listProjectApprovals(projectId: string): Promise<ProjectApprovalRow[]> {
  return db.query.projectApprovals.findMany({
    where: eq(schema.projectApprovals.projectId, projectId),
    orderBy: [desc(schema.projectApprovals.createdAt)],
  })
}

export async function getProjectApproval(id: string): Promise<ProjectApprovalRow | null> {
  return (await db.query.projectApprovals.findFirst({ where: eq(schema.projectApprovals.id, id) })) ?? null
}

export async function createProjectApproval(
  input: CreateProjectApprovalInput,
): Promise<ProjectApprovalRow> {
  const now = Date.now()
  const id = newProjectApprovalId()

  db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, input.projectId)).get()
    if (!project) {
      throw new PaacApprovalServiceError(
        `Project not found: ${input.projectId}`,
        'PAAC_APPROVAL_PROJECT_NOT_FOUND',
      )
    }
    if (input.taskId) {
      const task = tx.select().from(schema.projectTasks).where(eq(schema.projectTasks.id, input.taskId)).get()
      if (!task || task.projectId !== input.projectId) {
        throw new PaacApprovalServiceError(`Invalid approval task: ${input.taskId}`, 'PAAC_APPROVAL_INVALID_INPUT')
      }
    }

    tx.insert(schema.projectApprovals)
      .values({
        id,
        projectId: input.projectId,
        taskId: input.taskId ?? null,
        status: 'REQUESTED',
        riskLevel: input.riskLevel,
        request: input.request,
        resolvedBy: null,
        decisionReason: null,
        version: 1,
        createdAt: now,
        resolvedAt: null,
      })
      .run()
  })

  // Fire-and-forget audit event
  recordAuditEvent({
    projectId: input.projectId,
    entityType: 'approval',
    entityId: id,
    action: 'created',
    actorId: null,
    metadata: {
      taskId: input.taskId ?? null,
      riskLevel: input.riskLevel,
    },
  }).catch(() => {})

  return requireApproval(id)
}

export async function executeApproval(
  id: string,
  input: ExecuteApprovalInput,
): Promise<ProjectApprovalRow> {
  const current = await requireApproval(id)
  if (!Number.isInteger(input.expectedVersion) || input.expectedVersion !== current.version) {
    throw new PaacApprovalServiceError('PAAC_APPROVAL_VERSION_CONFLICT', 'PAAC_APPROVAL_VERSION_CONFLICT')
  }
  if (current.status !== 'APPROVED') {
    throw new PaacApprovalServiceError('Only an APPROVED approval can be executed', 'PAAC_APPROVAL_INVALID_INPUT')
  }

  await db
    .update(schema.projectApprovals)
    .set({
      status: 'EXECUTED',
      resolvedBy: input.executedBy,
      version: current.version + 1,
      resolvedAt: Date.now(),
    })
    .where(eq(schema.projectApprovals.id, id))

  // Fire-and-forget audit event
  recordAuditEvent({
    projectId: current.projectId,
    entityType: 'approval',
    entityId: id,
    action: 'executed',
    actorId: input.executedBy,
    metadata: {
      previousStatus: current.status,
      newStatus: 'EXECUTED',
    },
  }).catch(() => {})

  return requireApproval(id)
}

export async function expireApproval(
  id: string,
  input: ExpireApprovalInput,
): Promise<ProjectApprovalRow> {
  const current = await requireApproval(id)
  if (!Number.isInteger(input.expectedVersion) || input.expectedVersion !== current.version) {
    throw new PaacApprovalServiceError('PAAC_APPROVAL_VERSION_CONFLICT', 'PAAC_APPROVAL_VERSION_CONFLICT')
  }
  if (current.status !== 'REQUESTED') {
    throw new PaacApprovalServiceError('Only a REQUESTED approval can be expired', 'PAAC_APPROVAL_INVALID_INPUT')
  }

  await db
    .update(schema.projectApprovals)
    .set({
      status: 'EXPIRED',
      decisionReason: input.reason?.trim() || null,
      version: current.version + 1,
      resolvedAt: Date.now(),
    })
    .where(eq(schema.projectApprovals.id, id))

  // Fire-and-forget audit event
  recordAuditEvent({
    projectId: current.projectId,
    entityType: 'approval',
    entityId: id,
    action: 'expired',
    actorId: null,
    metadata: {
      previousStatus: current.status,
      newStatus: 'EXPIRED',
      reason: input.reason?.trim() || null,
    },
  }).catch(() => {})

  return requireApproval(id)
}

export async function resolveProjectApproval(
  id: string,
  input: ResolveProjectApprovalInput,
): Promise<ProjectApprovalRow> {
  const current = await requireApproval(id)
  if (!Number.isInteger(input.expectedVersion) || input.expectedVersion !== current.version) {
    throw new PaacApprovalServiceError('PAAC_APPROVAL_VERSION_CONFLICT', 'PAAC_APPROVAL_VERSION_CONFLICT')
  }
  if (current.status !== 'REQUESTED') {
    throw new PaacApprovalServiceError('Approval is not in REQUESTED status', 'PAAC_APPROVAL_INVALID_INPUT')
  }
  const resolvedBy = input.resolvedBy.trim()
  if (!resolvedBy) throw new PaacApprovalServiceError('resolvedBy is required', 'PAAC_APPROVAL_INVALID_INPUT')

  await db
    .update(schema.projectApprovals)
    .set({
      status: input.status,
      resolvedBy,
      decisionReason: input.decisionReason?.trim() || null,
      version: current.version + 1,
      resolvedAt: Date.now(),
    })
    .where(eq(schema.projectApprovals.id, id))

  // Fire-and-forget audit event
  const auditAction = input.status === 'APPROVED' ? 'approved' : input.status === 'REJECTED' ? 'rejected' : 'updated'
  recordAuditEvent({
    projectId: current.projectId,
    entityType: 'approval',
    entityId: id,
    action: auditAction,
    actorId: resolvedBy,
    metadata: {
      previousStatus: current.status,
      newStatus: input.status,
      decisionReason: input.decisionReason?.trim() || null,
    },
  }).catch(() => {})

  return requireApproval(id)
}

async function requireApproval(id: string): Promise<ProjectApprovalRow> {
  const approval = await getProjectApproval(id)
  if (!approval) throw new PaacApprovalServiceError(`Approval not found: ${id}`, 'PAAC_APPROVAL_NOT_FOUND')
  return approval
}
