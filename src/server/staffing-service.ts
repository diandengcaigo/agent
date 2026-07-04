import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { StaffingAssignmentRow } from '@/db/schema'
import { newId } from '@/server/ids'

import { appendProjectEventInTransaction } from './paac-event-service'

export type StaffingAssignmentStatus = StaffingAssignmentRow['status']

export class StaffingServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'STAFFING_NOT_FOUND'
      | 'STAFFING_PROJECT_NOT_FOUND'
      | 'STAFFING_VERSION_CONFLICT'
      | 'STAFFING_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'StaffingServiceError'
  }
}

export interface CreateStaffingAssignmentInput {
  roleName: string
  assigneeId: string
  backupAssigneeId?: string | null
  capacityPercent?: number
  handoverSummary?: string | null
  dependencyTeam?: string | null
  dependencyContract?: string | null
  status?: StaffingAssignmentStatus
}

export interface UpdateStaffingAssignmentInput {
  expectedVersion: number
  roleName?: string
  assigneeId?: string
  backupAssigneeId?: string | null
  capacityPercent?: number
  handoverSummary?: string | null
  dependencyTeam?: string | null
  dependencyContract?: string | null
  status?: StaffingAssignmentStatus
}

export interface StaffingReadiness {
  status: 'BLOCKED' | 'READY'
  reason: string | null
  totalAssignments: number
  openAssignments: number
  staffedAssignments: number
  handedOffAssignments: number
  missingBackups: number
  missingHandoverSummaries: number
  missingDependencyContracts: number
  capacitySummary: {
    requested: number
    averageCapacityPercent: number
  }
  dependencySummary: {
    linkedAssignments: number
    missingContracts: number
  }
  handoverSummary: {
    documentedAssignments: number
    missingDocuments: number
  }
  blockers: string[]
  nextStep: string
}

export async function listStaffingAssignments(projectId: string): Promise<StaffingAssignmentRow[]> {
  return db.query.staffingAssignments.findMany({
    where: eq(schema.staffingAssignments.projectId, projectId),
    orderBy: [desc(schema.staffingAssignments.createdAt)],
  })
}

export async function createStaffingAssignment(projectId: string, input: CreateStaffingAssignmentInput): Promise<StaffingAssignmentRow> {
  const normalized = normalizeCreateInput(input)
  const now = Date.now()
  const id = newId('sta')

  db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get()
    if (!project) {
      throw new StaffingServiceError(`Project not found: ${projectId}`, 'STAFFING_PROJECT_NOT_FOUND')
    }

    tx.insert(schema.staffingAssignments)
      .values({
        id,
        projectId,
        roleName: normalized.roleName,
        assigneeId: normalized.assigneeId,
        backupAssigneeId: normalized.backupAssigneeId,
        capacityPercent: normalized.capacityPercent,
        handoverSummary: normalized.handoverSummary,
        dependencyTeam: normalized.dependencyTeam,
        dependencyContract: normalized.dependencyContract,
        status: normalized.status,
        version: 1,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    appendProjectEventInTransaction(tx, {
      projectId,
      type: 'staffing.created',
      actorType: 'system',
      payload: {
        staffingAssignmentId: id,
        roleName: normalized.roleName,
        assigneeId: normalized.assigneeId,
        backupAssigneeId: normalized.backupAssigneeId,
        capacityPercent: normalized.capacityPercent,
        dependencyTeam: normalized.dependencyTeam,
      },
      idempotencyKey: `staffing.created:${projectId}:${id}`,
    })
  })

  return requireStaffingAssignment(id)
}

export async function updateStaffingAssignment(
  id: string,
  input: UpdateStaffingAssignmentInput,
  projectId?: string,
): Promise<StaffingAssignmentRow> {
  const current = await requireStaffingAssignment(id)
  if (projectId !== undefined && current.projectId !== projectId) {
    throw new StaffingServiceError(`Staffing assignment not found: ${id}`, 'STAFFING_NOT_FOUND')
  }
  if (!Number.isInteger(input.expectedVersion) || input.expectedVersion !== current.version) {
    throw new StaffingServiceError('STAFFING_VERSION_CONFLICT', 'STAFFING_VERSION_CONFLICT')
  }

  const normalized = normalizeUpdateInput(input)
  const now = Date.now()

  db.transaction((tx) => {
    tx
      .update(schema.staffingAssignments)
      .set({
        roleName: normalized.roleName ?? current.roleName,
        assigneeId: normalized.assigneeId ?? current.assigneeId,
        backupAssigneeId: normalized.backupAssigneeId ?? current.backupAssigneeId,
        capacityPercent: normalized.capacityPercent ?? current.capacityPercent,
        handoverSummary: normalized.handoverSummary ?? current.handoverSummary,
        dependencyTeam: normalized.dependencyTeam ?? current.dependencyTeam,
        dependencyContract: normalized.dependencyContract ?? current.dependencyContract,
        status: normalized.status ?? current.status,
        version: current.version + 1,
        updatedAt: now,
      })
      .where(eq(schema.staffingAssignments.id, id))
      .run()

    appendProjectEventInTransaction(tx, {
      projectId: current.projectId,
      type: 'staffing.updated',
      actorType: 'system',
      payload: {
        staffingAssignmentId: id,
        expectedVersion: input.expectedVersion,
        patch: {
          ...(normalized.roleName !== undefined ? { roleName: normalized.roleName } : {}),
          ...(normalized.assigneeId !== undefined ? { assigneeId: normalized.assigneeId } : {}),
          ...(normalized.backupAssigneeId !== undefined ? { backupAssigneeId: normalized.backupAssigneeId } : {}),
          ...(normalized.capacityPercent !== undefined ? { capacityPercent: normalized.capacityPercent } : {}),
          ...(normalized.handoverSummary !== undefined ? { handoverSummary: normalized.handoverSummary } : {}),
          ...(normalized.dependencyTeam !== undefined ? { dependencyTeam: normalized.dependencyTeam } : {}),
          ...(normalized.dependencyContract !== undefined ? { dependencyContract: normalized.dependencyContract } : {}),
          ...(normalized.status !== undefined ? { status: normalized.status } : {}),
        },
      },
      idempotencyKey: `staffing.updated:${id}:${current.version}`,
    })
  })

  return requireStaffingAssignment(id)
}

export async function getStaffingReadiness(projectId: string): Promise<StaffingReadiness> {
  const assignments = await listStaffingAssignments(projectId)
  if (assignments.length === 0) {
    return {
      status: 'BLOCKED',
      reason: 'Staffing model is empty',
      totalAssignments: 0,
      openAssignments: 0,
      staffedAssignments: 0,
      handedOffAssignments: 0,
      missingBackups: 0,
      missingHandoverSummaries: 0,
      missingDependencyContracts: 0,
      capacitySummary: {
        requested: 0,
        averageCapacityPercent: 0,
      },
      dependencySummary: {
        linkedAssignments: 0,
        missingContracts: 0,
      },
      handoverSummary: {
        documentedAssignments: 0,
        missingDocuments: 0,
      },
      blockers: ['Staffing model is empty'],
      nextStep: 'Assign roles, backups, and dependency contracts before execution.',
    }
  }

  const openAssignments = assignments.filter((assignment) => assignment.status === 'OPEN')
  const staffedAssignments = assignments.filter((assignment) => assignment.status === 'STAFFED').length
  const handedOffAssignments = assignments.filter((assignment) => assignment.status === 'HANDED_OFF').length
  const missingBackups = assignments.filter((assignment) => !normalizeOptionalString(assignment.backupAssigneeId)).length
  const missingHandoverSummaries = assignments.filter((assignment) => !normalizeOptionalString(assignment.handoverSummary)).length
  const missingDependencyContracts = assignments.filter(
    (assignment) => normalizeOptionalString(assignment.dependencyTeam) && !normalizeOptionalString(assignment.dependencyContract),
  ).length
  const linkedAssignments = assignments.filter((assignment) => normalizeOptionalString(assignment.dependencyTeam)).length
  const documentedAssignments = assignments.filter((assignment) => normalizeOptionalString(assignment.handoverSummary)).length
  const totalCapacity = assignments.reduce((sum, assignment) => sum + assignment.capacityPercent, 0)
  const blocked = openAssignments.length > 0 || missingBackups > 0 || missingHandoverSummaries > 0 || missingDependencyContracts > 0
  const blockers = [
    openAssignments.length > 0 ? `${openAssignments.length} assignment(s) are still open` : null,
    missingBackups > 0 ? `${missingBackups} assignment(s) are missing backups` : null,
    missingHandoverSummaries > 0 ? `${missingHandoverSummaries} assignment(s) are missing handover summaries` : null,
    missingDependencyContracts > 0 ? `${missingDependencyContracts} dependency contract(s) are missing` : null,
  ].filter((item): item is string => item !== null)

  return {
    status: blocked ? 'BLOCKED' : 'READY',
    reason: blocked ? blockers[0] ?? 'Staffing, handover, or dependency coverage is incomplete' : null,
    totalAssignments: assignments.length,
    openAssignments: openAssignments.length,
    staffedAssignments,
    handedOffAssignments,
    missingBackups,
    missingHandoverSummaries,
    missingDependencyContracts,
    capacitySummary: {
      requested: totalCapacity,
      averageCapacityPercent: Math.round((totalCapacity * 10) / assignments.length) / 10,
    },
    dependencySummary: {
      linkedAssignments,
      missingContracts: missingDependencyContracts,
    },
    handoverSummary: {
      documentedAssignments,
      missingDocuments: missingHandoverSummaries,
    },
    blockers,
    nextStep: blocked
      ? 'Close staffing gaps by assigning backups, documenting handover, and completing dependency contracts.'
      : 'Staffing is launch-ready. Keep backups and handover documentation current as work moves.',
  }
}

function normalizeCreateInput(input: CreateStaffingAssignmentInput) {
  return {
    roleName: normalizeRequired(input.roleName, 'roleName'),
    assigneeId: normalizeRequired(input.assigneeId, 'assigneeId'),
    backupAssigneeId: normalizeOptionalString(input.backupAssigneeId),
    capacityPercent: normalizeCapacity(input.capacityPercent ?? 100),
    handoverSummary: normalizeOptionalString(input.handoverSummary),
    dependencyTeam: normalizeOptionalString(input.dependencyTeam),
    dependencyContract: normalizeOptionalString(input.dependencyContract),
    status: input.status ?? 'OPEN',
  }
}

function normalizeUpdateInput(input: UpdateStaffingAssignmentInput) {
  return {
    roleName: input.roleName !== undefined ? normalizeRequired(input.roleName, 'roleName') : undefined,
    assigneeId: input.assigneeId !== undefined ? normalizeRequired(input.assigneeId, 'assigneeId') : undefined,
    backupAssigneeId: input.backupAssigneeId !== undefined ? normalizeOptionalString(input.backupAssigneeId) : undefined,
    capacityPercent: input.capacityPercent !== undefined ? normalizeCapacity(input.capacityPercent) : undefined,
    handoverSummary: input.handoverSummary !== undefined ? normalizeOptionalString(input.handoverSummary) : undefined,
    dependencyTeam: input.dependencyTeam !== undefined ? normalizeOptionalString(input.dependencyTeam) : undefined,
    dependencyContract: input.dependencyContract !== undefined ? normalizeOptionalString(input.dependencyContract) : undefined,
    status: input.status,
  }
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    throw new StaffingServiceError(`STAFFING_INVALID_INPUT: ${field} is required`, 'STAFFING_INVALID_INPUT')
  }
  return trimmed
}

function normalizeCapacity(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > 100) {
    throw new StaffingServiceError('STAFFING_INVALID_INPUT: capacityPercent must be 1..100', 'STAFFING_INVALID_INPUT')
  }
  return value
}

async function requireStaffingAssignment(id: string): Promise<StaffingAssignmentRow> {
  const assignment = await db.query.staffingAssignments.findFirst({ where: eq(schema.staffingAssignments.id, id) })
  if (!assignment) throw new StaffingServiceError(`Staffing assignment not found: ${id}`, 'STAFFING_NOT_FOUND')
  return assignment
}
