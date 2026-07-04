import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectMemoryRow, ProjectRow, ProjectTaskRow, SessionRetroRow } from '@/db/schema'

import { getDecisionLedgerReadiness } from './decision-ledger-service'
import { getProjectReadiness } from './readiness-service'
import { getStaffingReadiness } from './staffing-service'
import { getWorkIntakeReadiness } from './work-intake-service'

export interface ProjectScorecardTaskSummary {
  total: number
  completed: number
  inProgress: number
  blocked: number
  completionRate: number
  statusSummary: {
    READY: number
    RUNNING: number
    WAITING_DEPENDENCY: number
    COMPLETED: number
    CANCELLED: number
  }
}

export interface ProjectScorecardHealthSummary {
  workIntake: 'BLOCKED' | 'READY'
  staffing: 'BLOCKED' | 'READY'
  teamCharter: 'BLOCKED' | 'READY'
  decisionLedger: 'BLOCKED' | 'READY'
  overall: 'BLOCKED' | 'READY'
  blockers: string[]
}

export interface ProjectScorecardSummary {
  status: 'BLOCKED' | 'READY'
  blockers: string[]
  nextStep: string
}

export interface ProjectScorecardFinanceSummary {
  budgetTokens: number | null
  budgetCostMicros: number | null
  spentTokens: number
  spentCostMicros: number
  tokenUtilizationPercent: number | null
  costUtilizationPercent: number | null
  remainingBudgetTokens: number | null
  remainingBudgetCostMicros: number | null
  stopLossTriggered: boolean
}

export interface ProjectScorecardLearningSummary {
  memories: number
  lessons: number
  conventions: number
  retros: number
  latestRetroAt: number | null
  recentLessons: string[]
  recentLessonSources: string[]
}

export interface ProjectScorecard {
  projectId: string
  projectName: string
  projectGoal: string
  summary: ProjectScorecardSummary
  performance: ProjectScorecardTaskSummary
  health: ProjectScorecardHealthSummary
  finance: ProjectScorecardFinanceSummary
  learning: ProjectScorecardLearningSummary
}

export async function getProjectScorecard(projectId: string): Promise<ProjectScorecard> {
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) })
  if (!project) {
    throw new Error(`Project not found: ${projectId}`)
  }

  const [tasks, memories, retros, workIntake, staffing, teamCharter, decisionLedger] = await Promise.all([
    db.query.projectTasks.findMany({ where: eq(schema.projectTasks.projectId, projectId) }),
    db.query.projectMemories.findMany({ where: eq(schema.projectMemories.projectId, projectId), orderBy: [desc(schema.projectMemories.createdAt)] }),
    db.query.sessionRetros.findMany({ where: eq(schema.sessionRetros.projectId, projectId), orderBy: [desc(schema.sessionRetros.createdAt)] }),
    getWorkIntakeReadiness(projectId),
    getStaffingReadiness(projectId),
    getProjectReadiness(projectId),
    getDecisionLedgerReadiness(projectId),
  ])

  const performance = summarizeTasks(tasks)
  const healthBlockers = [
    workIntake.status === 'BLOCKED' ? `work intake: ${workIntake.reason ?? 'blocked'}` : null,
    staffing.status === 'BLOCKED' ? `staffing: ${staffing.reason ?? 'blocked'}` : null,
    teamCharter.status === 'BLOCKED' ? `team charter: ${teamCharter.reason ?? 'blocked'}` : null,
    decisionLedger.status === 'BLOCKED' ? `decision ledger: ${decisionLedger.reason ?? 'blocked'}` : null,
    performance.blocked > 0 ? `${performance.blocked} task(s) are waiting on dependencies` : null,
    project.budgetTokens !== null &&
    project.budgetTokens !== undefined &&
    (project.spentTokens ?? 0) > project.budgetTokens
      ? 'token budget is exhausted'
      : null,
    project.budgetCostMicros !== null &&
    project.budgetCostMicros !== undefined &&
    (project.spentCostMicros ?? 0) > project.budgetCostMicros
      ? 'cost budget is exhausted'
      : null,
  ].filter((item): item is string => item !== null)
  const summary = summarizeProjectSummary(healthBlockers)

  return {
    projectId,
    projectName: project.name,
    projectGoal: project.goal,
    summary,
    performance,
    health: {
      workIntake: workIntake.status,
      staffing: staffing.status,
      teamCharter: teamCharter.status,
      decisionLedger: decisionLedger.status,
      overall: healthBlockers.length > 0 ? 'BLOCKED' : 'READY',
      blockers: healthBlockers,
    },
    finance: summarizeFinance(project),
    learning: summarizeLearning(memories, retros),
  }
}

function summarizeTasks(tasks: ProjectTaskRow[]): ProjectScorecardTaskSummary {
  const total = tasks.length
  const completed = tasks.filter((task) => task.status === 'COMPLETED').length
  const inProgress = tasks.filter((task) => task.status === 'RUNNING' || task.status === 'READY').length
  const blocked = tasks.filter((task) => task.status === 'WAITING_DEPENDENCY').length
  const completionRate = total > 0 ? Math.round((completed * 1000) / total) / 10 : 0
  return {
    total,
    completed,
    inProgress,
    blocked,
    completionRate,
    statusSummary: {
      READY: tasks.filter((task) => task.status === 'READY').length,
      RUNNING: tasks.filter((task) => task.status === 'RUNNING').length,
      WAITING_DEPENDENCY: tasks.filter((task) => task.status === 'WAITING_DEPENDENCY').length,
      COMPLETED: completed,
      CANCELLED: tasks.filter((task) => task.status === 'CANCELLED').length,
    },
  }
}

function summarizeFinance(project: ProjectRow): ProjectScorecardFinanceSummary {
  const spentTokens = project.spentTokens ?? 0
  const spentCostMicros = project.spentCostMicros ?? 0
  const tokenUtilizationPercent =
    project.budgetTokens && project.budgetTokens > 0 ? Math.min(100, Math.round((spentTokens * 1000) / project.budgetTokens) / 10) : null
  const costUtilizationPercent =
    project.budgetCostMicros && project.budgetCostMicros > 0
      ? Math.min(100, Math.round((spentCostMicros * 1000) / project.budgetCostMicros) / 10)
      : null
  const stopLossTriggered =
    (project.budgetTokens !== null && project.budgetTokens !== undefined && spentTokens > project.budgetTokens) ||
    (project.budgetCostMicros !== null && project.budgetCostMicros !== undefined && spentCostMicros > project.budgetCostMicros)

  return {
    budgetTokens: project.budgetTokens ?? null,
    budgetCostMicros: project.budgetCostMicros ?? null,
    spentTokens,
    spentCostMicros,
    tokenUtilizationPercent,
    costUtilizationPercent,
    remainingBudgetTokens:
      project.budgetTokens !== null && project.budgetTokens !== undefined ? Math.max(0, project.budgetTokens - spentTokens) : null,
    remainingBudgetCostMicros:
      project.budgetCostMicros !== null && project.budgetCostMicros !== undefined ? Math.max(0, project.budgetCostMicros - spentCostMicros) : null,
    stopLossTriggered,
  }
}

function summarizeLearning(memories: ProjectMemoryRow[], retros: SessionRetroRow[]): ProjectScorecardLearningSummary {
  const lessons = memories.filter((memory) => memory.type === 'lesson').length
  const conventions = memories.filter((memory) => memory.type === 'convention').length
  const recentLessons = memories
    .filter((memory) => memory.type === 'lesson')
    .slice(0, 3)
    .map((memory) => memory.content)
  const recentLessonSources = memories
    .filter((memory) => memory.type === 'lesson')
    .slice(0, 3)
    .map((memory) => memory.source)

  return {
    memories: memories.length,
    lessons,
    conventions,
    retros: retros.length,
    latestRetroAt: retros.length > 0 ? Math.max(...retros.map((retro) => retro.createdAt)) : null,
    recentLessons,
    recentLessonSources,
  }
}

function summarizeProjectSummary(blockers: string[]): ProjectScorecardSummary {
  if (blockers.length === 0) {
    return {
      status: 'READY',
      blockers: [],
      nextStep: 'Scorecard is healthy. Keep execution, finance, and learning loops current.',
    }
  }

  return {
    status: 'BLOCKED',
    blockers,
    nextStep: blockers[0],
  }
}
