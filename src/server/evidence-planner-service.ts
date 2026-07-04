import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectRow } from '@/db/schema'
import { detectGoalDrift, listGoalDriftEvents } from './goal-ledger-service'
import { listWorldStateItems } from './world-state-service'
import { listEpistemicLedgerEntries } from './epistemic-ledger-service'

export type EvidenceActionKind =
  | 'resolve_unknown'
  | 'validate_assumption'
  | 'observe_world_state'
  | 'reconcile_world_state'
  | 'revisit_goal_drift'

export interface EvidenceAction {
  id: string
  kind: EvidenceActionKind
  title: string
  subjectType: string
  subjectKey: string
  priority: 'high' | 'medium' | 'low'
  expectedInformationGain: number
  effort: number
  reason: string
  evidenceSources: string[]
}

export interface EvidenceAcquisitionSummary {
  totalActions: number
  highPriority: number
  mediumPriority: number
  lowPriority: number
  expectedInformationGain: number
  focusAreas: string[]
  plannerState: 'idle' | 'active' | 'critical'
}

export interface EvidenceAcquisitionPlan {
  project: ProjectRow
  actions: EvidenceAction[]
  summary: EvidenceAcquisitionSummary
}

export async function getEvidenceAcquisitionPlan(projectId: string): Promise<EvidenceAcquisitionPlan> {
  const project = await requireProject(projectId)
  const [entries, worldState, goalDrifts, goalDriftSummary] = await Promise.all([
    listEpistemicLedgerEntries(projectId),
    listWorldStateItems(projectId),
    listGoalDriftEvents(projectId),
    detectGoalDrift(projectId),
  ])

  const actions = buildActions({
    epistemicEntries: entries,
    worldState,
    goalDrifts,
    goalDriftSummary,
  })

  return {
    project,
    actions,
    summary: summarizeActions(actions),
  }
}

function buildActions(args: {
  epistemicEntries: Awaited<ReturnType<typeof listEpistemicLedgerEntries>>
  worldState: Awaited<ReturnType<typeof listWorldStateItems>>
  goalDrifts: Awaited<ReturnType<typeof listGoalDriftEvents>>
  goalDriftSummary: Awaited<ReturnType<typeof detectGoalDrift>>
}): EvidenceAction[] {
  const actions: EvidenceAction[] = []

  for (const entry of args.epistemicEntries) {
    if (entry.kind === 'unknown' && entry.status === 'open') {
      actions.push({
        id: `unknown:${entry.id}`,
        kind: 'resolve_unknown',
        title: `Resolve unknown: ${entry.statement}`,
        subjectType: entry.subjectType,
        subjectKey: entry.subjectKey,
        priority: 'high',
        expectedInformationGain: 0.95,
        effort: 0.55,
        reason: entry.unknownReason ?? 'Unknown registry entries should be converted into evidence-backed facts or explicit assumptions.',
        evidenceSources: [
          'src/server/epistemic-ledger-service.ts',
          'docs/paac-control-evidence.md',
        ],
      })
    } else if (entry.kind === 'assumption' && entry.confidence < 70 && entry.status === 'open') {
      actions.push({
        id: `assumption:${entry.id}`,
        kind: 'validate_assumption',
        title: `Validate assumption: ${entry.statement}`,
        subjectType: entry.subjectType,
        subjectKey: entry.subjectKey,
        priority: entry.confidence < 50 ? 'high' : 'medium',
        expectedInformationGain: clamp01((70 - entry.confidence) / 70),
        effort: 0.4,
        reason: 'Low-confidence assumptions should be tested before they influence higher-level planning.',
        evidenceSources: [
          'src/server/epistemic-ledger-service.ts',
          'src/server/agent-draft-service.ts',
        ],
      })
    }
  }

  for (const item of args.worldState) {
    if (item.reconciliationState === 'desired') {
      actions.push({
        id: `world-observe:${item.id}`,
        kind: 'observe_world_state',
        title: `Observe world state: ${item.subjectType}:${item.subjectKey}`,
        subjectType: item.subjectType,
        subjectKey: item.subjectKey,
        priority: 'medium',
        expectedInformationGain: 0.7,
        effort: 0.35,
        reason: 'Desired-only world state should be observed to decide whether the project is still aligned.',
        evidenceSources: [
          'src/server/world-state-service.ts',
          'src/server/goal-ledger-service.ts',
        ],
      })
    } else if (item.reconciliationState === 'drifted') {
      actions.push({
        id: `world-reconcile:${item.id}`,
        kind: 'reconcile_world_state',
        title: `Reconcile drifted world state: ${item.subjectType}:${item.subjectKey}`,
        subjectType: item.subjectType,
        subjectKey: item.subjectKey,
        priority: 'high',
        expectedInformationGain: 0.9,
        effort: 0.6,
        reason: item.driftReason ?? 'Observed state diverges from the desired state and should be reconciled or rewritten.',
        evidenceSources: [
          'src/server/world-state-service.ts',
          'docs/paac-diff-ledger.md',
        ],
      })
    }
  }

  for (const drift of args.goalDrifts) {
    if (drift.status === 'open') {
      actions.push({
        id: `goal-drift:${drift.id}`,
        kind: 'revisit_goal_drift',
        title: `Revisit goal drift: ${drift.reason}`,
        subjectType: 'goal',
        subjectKey: drift.goalId ?? 'project',
        priority: drift.severity === 'high' ? 'high' : 'medium',
        expectedInformationGain: drift.severity === 'high' ? 0.88 : 0.72,
        effort: drift.severity === 'high' ? 0.55 : 0.4,
        reason: 'Open goal drift indicates the current plan may be chasing the wrong target.',
        evidenceSources: [
          'src/server/goal-ledger-service.ts',
          'docs/superpowers/plans/2026-06-29-paac-v17-gap-plan.md',
        ],
      })
    }
  }

  if (args.goalDriftSummary.driftState === 'drifted' && actions.length === 0) {
    actions.push({
      id: 'goal-drift:summary',
      kind: 'revisit_goal_drift',
      title: 'Revisit goal drift summary',
      subjectType: 'goal',
      subjectKey: projectKey(args.goalDriftSummary.blockers[0] ?? 'project'),
      priority: 'high',
      expectedInformationGain: 0.8,
      effort: 0.5,
      reason: 'Goal drift is present even if no single drift event remains open.',
      evidenceSources: ['src/server/goal-ledger-service.ts'],
    })
  }

  return actions
    .map((action) => ({
      ...action,
      expectedInformationGain: clamp01(action.expectedInformationGain),
      effort: clamp01(action.effort),
    }))
    .sort((a, b) => {
      const priorityDelta = priorityRank(a.priority) - priorityRank(b.priority)
      if (priorityDelta !== 0) return priorityDelta
      return b.expectedInformationGain - a.expectedInformationGain
    })
}

function summarizeActions(actions: EvidenceAction[]): EvidenceAcquisitionSummary {
  const summary: EvidenceAcquisitionSummary = {
    totalActions: actions.length,
    highPriority: 0,
    mediumPriority: 0,
    lowPriority: 0,
    expectedInformationGain: 0,
    focusAreas: [],
    plannerState: 'idle',
  }

  for (const action of actions) {
    summary[action.priority === 'high' ? 'highPriority' : action.priority === 'medium' ? 'mediumPriority' : 'lowPriority'] += 1
    summary.expectedInformationGain += action.expectedInformationGain
    summary.focusAreas.push(`${action.subjectType}:${action.subjectKey}`)
  }

  summary.expectedInformationGain = actions.length > 0 ? Number((summary.expectedInformationGain / actions.length).toFixed(2)) : 0
  summary.focusAreas = Array.from(new Set(summary.focusAreas)).slice(0, 8)
  summary.plannerState =
    summary.highPriority > 0 ? 'critical' : summary.totalActions > 0 ? 'active' : 'idle'
  return summary
}

async function requireProject(projectId: string): Promise<ProjectRow> {
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) })
  if (!project) {
    throw new Error(`Project not found: ${projectId}`)
  }
  return project
}

function priorityRank(priority: EvidenceAction['priority']): number {
  return priority === 'high' ? 0 : priority === 'medium' ? 1 : 2
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(1, value))
}

function projectKey(input: string): string {
  return input.replace(/^.*?:\s*/, '').trim() || 'project'
}
