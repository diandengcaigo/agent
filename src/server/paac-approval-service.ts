import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectApprovalRow } from '@/db/schema'
import { newProjectApprovalId } from '@/server/ids'
import { appendProjectEventInTransaction } from './paac-event-service'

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
        status: 'PENDING',
        riskLevel: input.riskLevel,
        request: input.request,
        resolvedBy: null,
        decisionReason: null,
        version: 1,
        createdAt: now,
        resolvedAt: null,
      })
      .run()

    appendProjectEventInTransaction(tx, {
      projectId: input.projectId,
      taskId: input.taskId ?? null,
      type: 'approval.requested',
      actorType: 'system',
      payload: {
        approvalId: id,
        taskId: input.taskId ?? null,
        riskLevel: input.riskLevel,
        request: input.request,
      },
      idempotencyKey: `approval.requested:${id}`,
    })
  })

  return requireApproval(id)
}

export async function resolveProjectApproval(
  id: string,
  input: ResolveProjectApprovalInput,
): Promise<ProjectApprovalRow> {
  const resolvedBy = input.resolvedBy.trim()
  if (!resolvedBy) throw new PaacApprovalServiceError('resolvedBy is required', 'PAAC_APPROVAL_INVALID_INPUT')

  await db.transaction((tx) => {
    const current = tx.select().from(schema.projectApprovals).where(eq(schema.projectApprovals.id, id)).get()
    if (!current) throw new PaacApprovalServiceError(`Approval not found: ${id}`, 'PAAC_APPROVAL_NOT_FOUND')
    if (!Number.isInteger(input.expectedVersion) || input.expectedVersion !== current.version) {
      throw new PaacApprovalServiceError('PAAC_APPROVAL_VERSION_CONFLICT', 'PAAC_APPROVAL_VERSION_CONFLICT')
    }
    if (current.status !== 'PENDING') {
      throw new PaacApprovalServiceError('Approval is not pending', 'PAAC_APPROVAL_INVALID_INPUT')
    }

    const decisionReason = input.decisionReason?.trim() || null
    const resolvedAt = Date.now()
    tx
      .update(schema.projectApprovals)
      .set({
        status: input.status,
        resolvedBy,
        decisionReason,
        version: current.version + 1,
        resolvedAt,
      })
      .where(eq(schema.projectApprovals.id, id))
      .run()

    appendProjectEventInTransaction(tx, {
      projectId: current.projectId,
      taskId: current.taskId ?? null,
      type: 'approval.resolved',
      actorType: 'system',
      payload: {
        approvalId: id,
        status: input.status,
        resolvedBy,
        decisionReason,
      },
      idempotencyKey: `approval.resolved:${id}:${current.version}`,
    })
  })

  return requireApproval(id)
}

async function requireApproval(id: string): Promise<ProjectApprovalRow> {
  const approval = await getProjectApproval(id)
  if (!approval) throw new PaacApprovalServiceError(`Approval not found: ${id}`, 'PAAC_APPROVAL_NOT_FOUND')
  return approval
}
