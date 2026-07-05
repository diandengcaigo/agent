import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { TeamCapabilityCoverage, TeamCharterRow } from '@/db/schema'
import { newId } from '@/server/ids'
import { assessProjectReadiness } from '@/server/readiness-service'

import { appendProjectEventInTransaction } from './paac-event-service'

export type TeamCharterReadinessStatus = TeamCharterRow['readinessStatus']

export class TeamCharterServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'TEAM_CHARTER_NOT_FOUND'
      | 'TEAM_CHARTER_PROJECT_NOT_FOUND'
      | 'TEAM_CHARTER_VERSION_CONFLICT'
      | 'TEAM_CHARTER_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'TeamCharterServiceError'
  }
}

export interface CreateTeamCharterInput {
  teamName: string
  mission: string
  outcomeContract: string
  ownerId: string
  authoritySummary: string
  exitCriteria?: string[]
  capabilityCoverage?: TeamCapabilityCoverage[]
}

export interface UpdateTeamCharterInput extends CreateTeamCharterInput {
  expectedVersion: number
}

interface NormalizedTeamCharterInput {
  teamName: string
  mission: string
  outcomeContract: string
  ownerId: string
  authoritySummary: string
  exitCriteria: string[]
  capabilityCoverage: TeamCapabilityCoverage[]
}

export interface TeamCharterReadiness {
  status: TeamCharterReadinessStatus
  reason: string | null
  blockers: string[]
  missingCapabilities: string[]
  totalRequiredCapabilities: number
  satisfiedRequiredCapabilities: number
  coverageSummary: {
    required: number
    satisfied: number
    optional: number
    unassigned: number
  }
  nextStep: string
}

export async function listTeamCharters(): Promise<TeamCharterRow[]> {
  return db.query.teamCharters.findMany({ orderBy: [desc(schema.teamCharters.updatedAt)] })
}

export async function getTeamCharter(projectId: string): Promise<TeamCharterRow | undefined> {
  return db.query.teamCharters.findFirst({ where: eq(schema.teamCharters.projectId, projectId) })
}

export async function createTeamCharter(projectId: string, input: CreateTeamCharterInput): Promise<TeamCharterRow> {
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) })
  if (!project) {
    throw new TeamCharterServiceError(`Project not found: ${projectId}`, 'TEAM_CHARTER_PROJECT_NOT_FOUND')
  }

  const normalized = normalizeTeamCharterInput(input)
  const now = Date.now()
  const id = newId('tc')
  const draftTeamCharter: TeamCharterRow = {
    id,
    projectId,
    teamName: normalized.teamName,
    mission: normalized.mission,
    outcomeContract: normalized.outcomeContract,
    ownerId: normalized.ownerId,
    authoritySummary: normalized.authoritySummary,
    capabilityCoverage: normalized.capabilityCoverage,
    exitCriteria: normalized.exitCriteria,
    readinessStatus: 'BLOCKED',
    readinessReason: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
  }
  const readiness = assessProjectReadiness(projectId, draftTeamCharter)

  db.transaction((tx) => {
    const existing = tx
      .select()
      .from(schema.teamCharters)
      .where(eq(schema.teamCharters.projectId, projectId))
      .get()
    if (existing) {
      throw new TeamCharterServiceError(`Team charter already exists for project: ${projectId}`, 'TEAM_CHARTER_INVALID_INPUT')
    }

    tx.insert(schema.teamCharters)
      .values({
        id,
        projectId,
        teamName: normalized.teamName,
        mission: normalized.mission,
        outcomeContract: normalized.outcomeContract,
        ownerId: normalized.ownerId,
        authoritySummary: normalized.authoritySummary,
        capabilityCoverage: normalized.capabilityCoverage,
        exitCriteria: normalized.exitCriteria,
        readinessStatus: readiness.status,
        readinessReason: readiness.reason,
        version: 1,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    appendProjectEventInTransaction(tx, {
      projectId,
      type: 'team_charter.created',
      actorType: 'system',
      payload: {
        teamCharterId: id,
        teamName: normalized.teamName,
        ownerId: normalized.ownerId,
        readinessStatus: readiness.status,
        missingCapabilities: readiness.missingCapabilities,
      },
      idempotencyKey: `team_charter.created:${projectId}`,
    })
  })

  return requireTeamCharter(projectId)
}

export async function updateTeamCharter(
  projectId: string,
  input: UpdateTeamCharterInput,
): Promise<TeamCharterRow> {
  const current = await requireTeamCharter(projectId)
  if (!Number.isInteger(input.expectedVersion) || input.expectedVersion !== current.version) {
    throw new TeamCharterServiceError('TEAM_CHARTER_VERSION_CONFLICT', 'TEAM_CHARTER_VERSION_CONFLICT')
  }

  const normalized = normalizeTeamCharterInput(input)
  const readiness = assessProjectReadiness(projectId, {
    ...current,
    teamName: normalized.teamName,
    mission: normalized.mission,
    outcomeContract: normalized.outcomeContract,
    ownerId: normalized.ownerId,
    authoritySummary: normalized.authoritySummary,
    capabilityCoverage: normalized.capabilityCoverage,
    exitCriteria: normalized.exitCriteria,
  })
  const now = Date.now()

  await db.transaction((tx) => {
    tx
      .update(schema.teamCharters)
      .set({
        teamName: normalized.teamName,
        mission: normalized.mission,
        outcomeContract: normalized.outcomeContract,
        ownerId: normalized.ownerId,
        authoritySummary: normalized.authoritySummary,
        capabilityCoverage: normalized.capabilityCoverage,
        exitCriteria: normalized.exitCriteria,
        readinessStatus: readiness.status,
        readinessReason: readiness.reason,
        version: current.version + 1,
        updatedAt: now,
      })
      .where(eq(schema.teamCharters.projectId, projectId))
      .run()

    appendProjectEventInTransaction(tx, {
      projectId,
      type: 'team_charter.updated',
      actorType: 'system',
      payload: {
        expectedVersion: input.expectedVersion,
        readinessStatus: readiness.status,
        missingCapabilities: readiness.missingCapabilities,
      },
      idempotencyKey: `team_charter.updated:${projectId}:${current.version}`,
    })
  })

  return requireTeamCharter(projectId)
}

export async function getTeamCharterReadiness(projectId: string): Promise<{ teamCharter: TeamCharterRow | null; readiness: TeamCharterReadiness }> {
  const teamCharter = await getTeamCharter(projectId)
  if (!teamCharter) {
    return {
      teamCharter: null,
      readiness: {
        status: 'BLOCKED',
        reason: 'Team charter is missing',
        blockers: ['Team charter is missing'],
        missingCapabilities: [],
        totalRequiredCapabilities: 0,
        satisfiedRequiredCapabilities: 0,
        coverageSummary: {
          required: 0,
          satisfied: 0,
          optional: 0,
          unassigned: 0,
        },
        nextStep: 'Create a team charter, assign required capability owners, and define exit criteria before launch.',
      },
    }
  }

  const readiness = assessProjectReadiness(projectId, teamCharter)
  return {
    teamCharter,
    readiness: {
      status: readiness.status,
      reason: readiness.reason,
      blockers: readiness.blockers,
      missingCapabilities: readiness.missingCapabilities,
      totalRequiredCapabilities: readiness.requiredCapabilities,
      satisfiedRequiredCapabilities: readiness.satisfiedRequiredCapabilities,
      coverageSummary: readiness.coverageSummary,
      nextStep: readiness.nextStep,
    },
  }
}

function normalizeTeamCharterInput(input: CreateTeamCharterInput): NormalizedTeamCharterInput {
  return {
    teamName: normalizeRequired(input.teamName, 'teamName'),
    mission: normalizeRequired(input.mission, 'mission'),
    outcomeContract: normalizeRequired(input.outcomeContract, 'outcomeContract'),
    ownerId: normalizeRequired(input.ownerId, 'ownerId'),
    authoritySummary: normalizeRequired(input.authoritySummary, 'authoritySummary'),
    exitCriteria: normalizeStringList(input.exitCriteria ?? []),
    capabilityCoverage: normalizeCapabilityCoverage(input.capabilityCoverage ?? []),
  }
}

function normalizeCapabilityCoverage(items: TeamCapabilityCoverage[]): TeamCapabilityCoverage[] {
  return items.map((item) => {
    const capability = normalizeRequired(item.capability, 'capability')
    return {
      capability,
      required: item.required !== false,
      ownerAgentId: normalizeOptionalString(item.ownerAgentId),
      notes: normalizeOptionalString(item.notes),
    }
  })
}

function normalizeStringList(values: string[]): string[] {
  return values.map((value) => value.trim()).filter(Boolean)
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new TeamCharterServiceError(`TEAM_CHARTER_INVALID_INPUT: ${field} is required`, 'TEAM_CHARTER_INVALID_INPUT')
  return trimmed
}

async function requireTeamCharter(projectId: string): Promise<TeamCharterRow> {
  const teamCharter = await getTeamCharter(projectId)
  if (!teamCharter) throw new TeamCharterServiceError(`TEAM_CHARTER_NOT_FOUND: ${projectId}`, 'TEAM_CHARTER_NOT_FOUND')
  return teamCharter
}
