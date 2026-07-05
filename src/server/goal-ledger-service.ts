import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { GoalDriftEventRow, GoalIntentRow, GoalLinkRow } from '@/db/schema'
import { newId } from '@/server/ids'
import type { ProjectRow } from '@/db/schema'

export type GoalIntentStatus = GoalIntentRow['status']
export type GoalIntentKind = GoalIntentRow['kind']
export type GoalLinkRelation = GoalLinkRow['relation']
export type GoalDriftStatus = GoalDriftEventRow['status']
export type GoalDriftSeverity = GoalDriftEventRow['severity']
export type GoalDriftType = GoalDriftEventRow['driftType']

export class GoalLedgerServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'GOAL_LEDGER_NOT_FOUND'
      | 'GOAL_LEDGER_INVALID_INPUT'
      | 'GOAL_LEDGER_PROJECT_NOT_FOUND'
      | 'GOAL_LEDGER_CONFLICT',
  ) {
    super(message)
    this.name = 'GoalLedgerServiceError'
  }
}

export interface CreateGoalIntentInput {
  title: string
  description: string
  kind?: GoalIntentKind
  parentGoalId?: string | null
  expectedProjectStatus?: string | null
  expectedSignals?: string[]
  evidence?: string[]
}

export interface RewriteGoalIntentInput {
  title?: string
  description?: string
  kind?: GoalIntentKind
  expectedProjectStatus?: string | null
  expectedSignals?: string[]
  evidence?: string[]
  reason: string
}

export interface RecordGoalDriftInput {
  goalId?: string | null
  driftType: GoalDriftType
  severity?: GoalDriftSeverity
  expectedProjectStatus?: string | null
  observedProjectStatus?: string | null
  expected: Record<string, unknown>
  observed: Record<string, unknown>
  reason: string
  suggestedRewrite?: string | null
}

export interface GoalLedgerSummary {
  totalGoals: number
  activeGoals: number
  supersededGoals: number
  blockedGoals: number
  completedGoals: number
  openDrifts: number
  resolvedDrifts: number
  driftState: 'clean' | 'needs_review' | 'drifted'
  blockers: string[]
}

export interface GoalGraphNode {
  goal: GoalIntentRow
  incoming: GoalLinkRow[]
  outgoing: GoalLinkRow[]
}

export interface GoalGraph {
  project: ProjectRow
  nodes: GoalGraphNode[]
  driftEvents: GoalDriftEventRow[]
  summary: GoalLedgerSummary
}

export async function listGoalIntents(projectId: string): Promise<GoalIntentRow[]> {
  return db.query.goalIntents.findMany({
    where: eq(schema.goalIntents.projectId, projectId),
    orderBy: [desc(schema.goalIntents.createdAt)],
  })
}

export async function listGoalDriftEvents(projectId: string): Promise<GoalDriftEventRow[]> {
  return db.query.goalDriftEvents.findMany({
    where: eq(schema.goalDriftEvents.projectId, projectId),
    orderBy: [desc(schema.goalDriftEvents.createdAt)],
  })
}

export async function listGoalLinks(projectId: string): Promise<GoalLinkRow[]> {
  return db.query.goalLinks.findMany({
    where: eq(schema.goalLinks.projectId, projectId),
    orderBy: [desc(schema.goalLinks.createdAt)],
  })
}

export async function createGoalIntent(
  projectId: string,
  input: CreateGoalIntentInput,
): Promise<GoalIntentRow> {
  const normalized = normalizeCreateInput(input)
  const now = Date.now()
  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get()
    if (!project) {
      throw new GoalLedgerServiceError(`Project not found: ${projectId}`, 'GOAL_LEDGER_PROJECT_NOT_FOUND')
    }
    if (normalized.parentGoalId) {
      const parent = tx
        .select()
        .from(schema.goalIntents)
        .where(eq(schema.goalIntents.id, normalized.parentGoalId))
        .get()
      if (!parent || parent.projectId !== projectId) {
        throw new GoalLedgerServiceError('Parent goal not found in project', 'GOAL_LEDGER_NOT_FOUND')
      }
    }

    const id = newId('gnt')
    tx
      .insert(schema.goalIntents)
      .values({
        id,
        projectId,
        parentGoalId: normalized.parentGoalId,
        rewriteOfGoalId: null,
        title: normalized.title,
        description: normalized.description,
        kind: normalized.kind,
        status: 'active',
        expectedProjectStatus: normalized.expectedProjectStatus,
        expectedSignals: normalized.expectedSignals,
        evidence: normalized.evidence,
        version: 1,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    if (normalized.parentGoalId) {
      tx
        .insert(schema.goalLinks)
        .values({
          id: newId('glk'),
          projectId,
          fromGoalId: normalized.parentGoalId,
          toGoalId: id,
          relation: 'refines',
          createdAt: now,
        })
        .run()
    }

    const created = tx.select().from(schema.goalIntents).where(eq(schema.goalIntents.id, id)).get()
    if (!created) {
      throw new GoalLedgerServiceError('Goal insert returned no row', 'GOAL_LEDGER_INVALID_INPUT')
    }
    return created
  })
}

export async function rewriteGoalIntent(
  goalId: string,
  input: RewriteGoalIntentInput,
  projectId?: string,
): Promise<GoalIntentRow> {
  const normalized = normalizeRewriteInput(input)
  const current = await requireGoal(goalId)
  if (projectId !== undefined && current.projectId !== projectId) {
    throw new GoalLedgerServiceError(`Goal not found: ${goalId}`, 'GOAL_LEDGER_NOT_FOUND')
  }
  const now = Date.now()

  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, current.projectId)).get()
    if (!project) {
      throw new GoalLedgerServiceError(`Project not found: ${current.projectId}`, 'GOAL_LEDGER_PROJECT_NOT_FOUND')
    }

    tx
      .update(schema.goalIntents)
      .set({
        status: 'superseded',
        supersededAt: now,
        updatedAt: now,
        version: current.version + 1,
      })
      .where(eq(schema.goalIntents.id, current.id))
      .run()

    const rewriteId = newId('gnt')
    const title = normalized.title ?? current.title
    const description = normalized.description ?? current.description
    tx
      .insert(schema.goalIntents)
      .values({
        id: rewriteId,
        projectId: current.projectId,
        parentGoalId: current.parentGoalId ?? current.id,
        rewriteOfGoalId: current.id,
        title,
        description,
        kind: normalized.kind ?? current.kind,
        status: 'active',
        expectedProjectStatus: normalized.expectedProjectStatus ?? current.expectedProjectStatus,
        expectedSignals: normalized.expectedSignals ?? current.expectedSignals,
        evidence: [...current.evidence, ...normalized.evidence],
        version: 1,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    tx
      .insert(schema.goalLinks)
      .values({
        id: newId('glk'),
        projectId: current.projectId,
        fromGoalId: current.id,
        toGoalId: rewriteId,
        relation: 'supersedes',
        createdAt: now,
      })
      .run()

    tx
      .insert(schema.goalDriftEvents)
      .values({
        id: newId('gdr'),
        projectId: current.projectId,
        goalId: current.id,
        driftType: 'manual_rewrite',
        severity: 'medium',
        status: 'resolved',
        observedProjectStatus: project.status,
        expectedProjectStatus: current.expectedProjectStatus,
        observed: {
          title: current.title,
          description: current.description,
          evidence: current.evidence,
        },
        expected: {
          title,
          description,
          evidence: [...current.evidence, ...normalized.evidence],
        },
        reason: normalized.reason,
        suggestedRewrite: rewriteId,
        createdAt: now,
        updatedAt: now,
        resolvedAt: now,
      })
      .run()

    const created = tx.select().from(schema.goalIntents).where(eq(schema.goalIntents.id, rewriteId)).get()
    if (!created) {
      throw new GoalLedgerServiceError('Goal rewrite insert returned no row', 'GOAL_LEDGER_INVALID_INPUT')
    }
    return created
  })
}

export async function recordGoalDrift(
  projectId: string,
  input: RecordGoalDriftInput,
): Promise<GoalDriftEventRow> {
  const normalized = normalizeDriftInput(input)
  const now = Date.now()
  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get()
    if (!project) {
      throw new GoalLedgerServiceError(`Project not found: ${projectId}`, 'GOAL_LEDGER_PROJECT_NOT_FOUND')
    }
    if (normalized.goalId) {
      const goal = tx.select().from(schema.goalIntents).where(eq(schema.goalIntents.id, normalized.goalId)).get()
      if (!goal || goal.projectId !== projectId) {
        throw new GoalLedgerServiceError('Goal not found in project', 'GOAL_LEDGER_NOT_FOUND')
      }
    }

    const id = newId('gdr')
    tx
      .insert(schema.goalDriftEvents)
      .values({
        id,
        projectId,
        goalId: normalized.goalId,
        driftType: normalized.driftType,
        severity: normalized.severity,
        status: 'open',
        observedProjectStatus: normalized.observedProjectStatus ?? null,
        expectedProjectStatus: normalized.expectedProjectStatus ?? null,
        observed: normalized.observed,
        expected: normalized.expected,
        reason: normalized.reason,
        suggestedRewrite: normalized.suggestedRewrite ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .run()
    const created = tx.select().from(schema.goalDriftEvents).where(eq(schema.goalDriftEvents.id, id)).get()
    if (!created) {
      throw new GoalLedgerServiceError('Goal drift insert returned no row', 'GOAL_LEDGER_INVALID_INPUT')
    }
    return created
  })
}

export async function detectGoalDrift(projectId: string): Promise<GoalLedgerSummary> {
  const [project, goals, drifts] = await Promise.all([
    requireProject(projectId),
    listGoalIntents(projectId),
    listGoalDriftEvents(projectId),
  ])

  const activeGoals = goals.filter((goal) => goal.status === 'active')
  const openDrifts = drifts.filter((drift) => drift.status === 'open')
  const blockers: string[] = []

  for (const goal of activeGoals) {
    if (goal.expectedProjectStatus && goal.expectedProjectStatus !== project.status) {
      blockers.push(`Goal ${goal.title} expects ${goal.expectedProjectStatus} but project is ${project.status}`)
    }
    if (goal.expectedSignals.length === 0) {
      blockers.push(`Goal ${goal.title} has no expected signals`)
    }
  }

  if (openDrifts.length > 0) {
    blockers.push(`${openDrifts.length} open drift event(s) need review`)
  }

  const hardDrift = openDrifts.length > 0 || blockers.some((blocker) => /expects .* but project is/i.test(blocker))
  const driftState: GoalLedgerSummary['driftState'] = blockers.length === 0 ? 'clean' : hardDrift ? 'drifted' : 'needs_review'

  return {
    totalGoals: goals.length,
    activeGoals: activeGoals.length,
    supersededGoals: goals.filter((goal) => goal.status === 'superseded').length,
    blockedGoals: goals.filter((goal) => goal.status === 'blocked').length,
    completedGoals: goals.filter((goal) => goal.status === 'completed').length,
    openDrifts: openDrifts.length,
    resolvedDrifts: drifts.filter((drift) => drift.status === 'resolved').length,
    driftState,
    blockers,
  }
}

export async function getGoalGraph(projectId: string): Promise<GoalGraph> {
  const project = await requireProject(projectId)
  const [goals, links, driftEvents, summary] = await Promise.all([
    listGoalIntents(projectId),
    listGoalLinks(projectId),
    listGoalDriftEvents(projectId),
    detectGoalDrift(projectId),
  ])

  const nodes: GoalGraphNode[] = goals.map((goal) => ({
    goal,
    incoming: links.filter((link) => link.toGoalId === goal.id),
    outgoing: links.filter((link) => link.fromGoalId === goal.id),
  }))

  return { project, nodes, driftEvents, summary }
}

export async function listGoalGraphNodes(projectId: string): Promise<GoalGraphNode[]> {
  return (await getGoalGraph(projectId)).nodes
}

function normalizeCreateInput(input: CreateGoalIntentInput) {
  const title = normalizeRequired(input.title, 'title')
  const description = normalizeRequired(input.description, 'description')
  return {
    title,
    description,
    kind: input.kind ?? 'objective',
    parentGoalId: normalizeOptionalString(input.parentGoalId ?? null),
    expectedProjectStatus: normalizeOptionalString(input.expectedProjectStatus ?? null),
    expectedSignals: normalizeStringList(input.expectedSignals ?? []),
    evidence: normalizeStringList(input.evidence ?? []),
  }
}

function normalizeRewriteInput(input: RewriteGoalIntentInput) {
  return {
    title: normalizeOptionalString(input.title ?? null),
    description: normalizeOptionalString(input.description ?? null),
    kind: input.kind,
    expectedProjectStatus: normalizeOptionalString(input.expectedProjectStatus ?? null),
    expectedSignals: input.expectedSignals ? normalizeStringList(input.expectedSignals) : undefined,
    evidence: normalizeStringList(input.evidence ?? []),
    reason: normalizeRequired(input.reason, 'reason'),
  }
}

function normalizeDriftInput(input: RecordGoalDriftInput) {
  return {
    goalId: normalizeOptionalString(input.goalId ?? null),
    driftType: input.driftType,
    severity: input.severity ?? 'low',
    expected: input.expected,
    observed: input.observed,
    reason: normalizeRequired(input.reason, 'reason'),
    observedProjectStatus: normalizeOptionalString(input.observedProjectStatus ?? null),
    expectedProjectStatus: normalizeOptionalString(input.expectedProjectStatus ?? null),
    suggestedRewrite: normalizeOptionalString(input.suggestedRewrite ?? null),
  }
}

function normalizeStringList(values: string[]): string[] {
  return values.map((value) => value.trim()).filter(Boolean)
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    throw new GoalLedgerServiceError(`GOAL_LEDGER_INVALID_INPUT: ${field} is required`, 'GOAL_LEDGER_INVALID_INPUT')
  }
  return trimmed
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

async function requireGoal(id: string): Promise<GoalIntentRow> {
  const goal = await db.query.goalIntents.findFirst({ where: eq(schema.goalIntents.id, id) })
  if (!goal) {
    throw new GoalLedgerServiceError(`Goal not found: ${id}`, 'GOAL_LEDGER_NOT_FOUND')
  }
  return goal
}

async function requireProject(id: string): Promise<ProjectRow> {
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, id) })
  if (!project) {
    throw new GoalLedgerServiceError(`Project not found: ${id}`, 'GOAL_LEDGER_PROJECT_NOT_FOUND')
  }
  return project
}
