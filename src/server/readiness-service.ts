import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { TeamCapabilityCoverage, TeamCharterRow } from '@/db/schema'

export type ReadinessStatus = 'BLOCKED' | 'READY'

export interface CapabilityCoverageEntry extends TeamCapabilityCoverage {
  status: 'SATISFIED' | 'UNASSIGNED' | 'OPTIONAL'
}

export interface CapabilityCoverageSummary {
  required: number
  satisfied: number
  optional: number
  unassigned: number
}

export interface ReadinessAssessment {
  projectId: string
  status: ReadinessStatus
  reason: string | null
  teamCharter: TeamCharterRow | null
  capabilityCoverage: CapabilityCoverageEntry[]
  coverageSummary: CapabilityCoverageSummary
  requiredCapabilities: number
  satisfiedRequiredCapabilities: number
  missingCapabilities: string[]
  blockers: string[]
  nextStep: string
}

export async function getProjectReadiness(projectId: string): Promise<ReadinessAssessment> {
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) })
  if (!project) {
    throw new Error(`Project not found: ${projectId}`)
  }

  const teamCharter = await db.query.teamCharters.findFirst({ where: eq(schema.teamCharters.projectId, projectId) })
  if (!teamCharter) {
    return {
      projectId,
      status: 'BLOCKED',
      reason: 'Team charter is missing',
      teamCharter: null,
      capabilityCoverage: [],
      coverageSummary: {
        required: 0,
        satisfied: 0,
        optional: 0,
        unassigned: 0,
      },
      requiredCapabilities: 0,
      satisfiedRequiredCapabilities: 0,
      missingCapabilities: [],
      blockers: ['Team charter is missing'],
      nextStep: 'Create a team charter, assign required capability owners, and define exit criteria before launch.',
    }
  }

  return assessProjectReadiness(projectId, teamCharter)
}

export function assessProjectReadiness(projectId: string, teamCharter: TeamCharterRow): ReadinessAssessment {
  const capabilityCoverage = normalizeCoverage(teamCharter.capabilityCoverage)
  const exitCriteria = normalizeStrings(teamCharter.exitCriteria)
  const requiredEntries = capabilityCoverage.filter((entry) => entry.required)
  const missingCapabilities = requiredEntries
    .filter((entry) => !entry.ownerAgentId)
    .map((entry) => entry.capability)
  const blockers = [
    exitCriteria.length === 0 ? 'Exit criteria are missing' : null,
    missingCapabilities.length > 0 ? `Missing owners for required capabilities: ${missingCapabilities.join(', ')}` : null,
  ].filter((item): item is string => item !== null)
  const coverageSummary = summarizeCoverage(capabilityCoverage)

  if (blockers.length > 0) {
    return {
      projectId,
      status: 'BLOCKED',
      reason: blockers[0],
      teamCharter,
      capabilityCoverage,
      coverageSummary,
      requiredCapabilities: requiredEntries.length,
      satisfiedRequiredCapabilities: requiredEntries.filter((entry) => entry.ownerAgentId).length,
      missingCapabilities,
      blockers,
      nextStep: summarizeNextStep(blockers),
    }
  }

  return {
    projectId,
    status: 'READY',
    reason: null,
    teamCharter,
    capabilityCoverage,
    coverageSummary,
    requiredCapabilities: requiredEntries.length,
    satisfiedRequiredCapabilities: requiredEntries.length,
    missingCapabilities: [],
    blockers: [],
    nextStep: 'The team charter is launch-ready. Proceed with release coordination and acceptance execution.',
  }
}

function normalizeCoverage(entries: TeamCapabilityCoverage[]): CapabilityCoverageEntry[] {
  return entries.map((entry) => ({
    capability: entry.capability.trim(),
    required: entry.required !== false,
    ownerAgentId: normalizeOptionalString(entry.ownerAgentId),
    notes: normalizeOptionalString(entry.notes),
    status: entry.required === false
      ? 'OPTIONAL'
      : normalizeOptionalString(entry.ownerAgentId)
        ? 'SATISFIED'
        : 'UNASSIGNED',
  }))
}

function normalizeStrings(values: string[]): string[] {
  return values.map((value) => value.trim()).filter(Boolean)
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function summarizeCoverage(entries: CapabilityCoverageEntry[]): CapabilityCoverageSummary {
  return {
    required: entries.filter((entry) => entry.required).length,
    satisfied: entries.filter((entry) => entry.status === 'SATISFIED').length,
    optional: entries.filter((entry) => entry.status === 'OPTIONAL').length,
    unassigned: entries.filter((entry) => entry.status === 'UNASSIGNED').length,
  }
}

function summarizeNextStep(blockers: string[]): string {
  const hasExitCriteriaBlocker = blockers.some((blocker) => blocker === 'Exit criteria are missing')
  const missingOwnersBlocker = blockers.find((blocker) => blocker.startsWith('Missing owners for required capabilities: '))

  if (hasExitCriteriaBlocker && missingOwnersBlocker) {
    return 'Define exit criteria and assign owners to the required capabilities before launch.'
  }
  if (hasExitCriteriaBlocker) {
    return 'Define exit criteria before launch.'
  }
  if (missingOwnersBlocker) {
    return 'Assign owners to the required capabilities before launch.'
  }
  return 'Resolve the listed blockers before launch.'
}
