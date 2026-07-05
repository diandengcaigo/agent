import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { AgentRunRow, ProjectRow } from '@/db/schema'
import type { AgentTaskResultReport } from '@/shared/types'
import { AppError } from './app-error'
import { listRunSideEffects, summarizeSideEffects } from './side-effect-ledger-service'
import { getProject } from './project-service'
import { parseTaskStatusReport } from './task-status-report'
import { getWorkflowOwnershipGraph, claimWorkflowOwnership, releaseWorkflowOwnership } from './workflow-ownership-service'

export interface PaacRunReviewEvidence {
  taskEventCount: number
  sideEffectCount: number
  fileChangeCount: number
  commandCount: number
  artifactCount: number
  changedFiles: string[]
  commands: string[]
  sideEffectSummary: ReturnType<typeof summarizeSideEffects>
}

export interface PaacRunReviewSummary {
  runId: string
  projectId: string | null
  projectName: string | null
  conversationId: string | null
  agentId: string | null
  agentName: string | null
  status: AgentRunRow['status'] | 'missing'
  error: string | null
  startedAt: number | null
  finishedAt: number | null
  taskStatusReport: ReturnType<typeof parseTaskStatusReport> | null
  evidence: PaacRunReviewEvidence
  ownership: Awaited<ReturnType<typeof getWorkflowOwnershipGraph>>['ownerships'][number] | null
  controls: string[]
  current: string
  statusTone: 'warn' | 'fail' | 'pass'
  evidenceRefs: string[]
}

export class PaacRunReviewError extends AppError {}

export async function getPaacRunReviewSummary(runId: string): Promise<PaacRunReviewSummary> {
  const run = await db.query.agentRuns.findFirst({ where: eq(schema.agentRuns.id, runId) })
  if (!run) {
    return {
      runId,
      projectId: null,
      projectName: null,
      conversationId: null,
      agentId: null,
      agentName: null,
      status: 'missing',
      error: 'Run not found',
      startedAt: null,
      finishedAt: null,
      taskStatusReport: null,
      evidence: emptyEvidence(),
      ownership: null,
      controls: ['Create a run before trying to review it.'],
      current: 'Run not found.',
      statusTone: 'fail',
      evidenceRefs: ['src/server/agent-runner.ts', 'src/db/schema.ts'],
    }
  }

  const [project, agent, taskEvents, sideEffects, ownershipGraph] = await Promise.all([
    run.conversationId ? getProjectForConversation(run.conversationId) : Promise.resolve(null),
    db.query.agents.findFirst({ where: eq(schema.agents.id, run.agentId) }),
    db.query.taskEvents.findMany({
      where: eq(schema.taskEvents.runId, runId),
      orderBy: [desc(schema.taskEvents.createdAt)],
      limit: 100,
    }),
    listRunSideEffects(runId),
    run.conversationId
      ? getProjectForConversation(run.conversationId).then((projectRow) => (projectRow ? getWorkflowOwnershipGraph(projectRow.id) : null))
      : Promise.resolve(null),
  ])

  const taskStatusReports = taskEvents
    .filter((event) => event.type === 'progress_reported' || event.type === 'task_blocked')
    .map((event) => parseTaskStatusReport(event.payload))
    .filter((report): report is NonNullable<typeof report> => Boolean(report))
  const latestReport = taskStatusReports[0] ?? null
  const resultReports = taskEvents
    .filter((event) => event.type === 'result_submitted')
    .map((event) => event.payload as AgentTaskResultReport)
  const changedFiles = uniqueStrings(resultReports.flatMap((report) => report.filesChanged?.map((file) => file.path) ?? []))
  const commands = uniqueStrings(
    resultReports.flatMap((report) => report.commandsRun?.map((command) => command.command) ?? []),
  )
  const fileChangeCount = resultReports.reduce((count, report) => count + (report.filesChanged?.length ?? 0), 0)
  const commandCount = resultReports.reduce((count, report) => count + (report.commandsRun?.length ?? 0), 0)
  const artifactCount = resultReports.reduce((count, report) => count + (report.tests?.length ?? 0), 0)
  const sideEffectSummary = summarizeSideEffects(sideEffects)

  const ownership = ownershipGraph?.ownerships.find(
    (row) => row.scopeType === 'workflow' && row.scopeKey === runId,
  ) ?? null
  const projectName = project?.name ?? null
  const statusTone: PaacRunReviewSummary['statusTone'] =
    run.status === 'failed' ? 'fail' : changedFiles.length > 0 || commands.length > 0 ? 'warn' : 'pass'

  return {
    runId,
    projectId: project?.id ?? null,
    projectName,
    conversationId: run.conversationId,
    agentId: run.agentId,
    agentName: agent?.name ?? null,
    status: run.status,
    error: run.error,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt ?? null,
    taskStatusReport: latestReport,
    evidence: {
      taskEventCount: taskEvents.length,
      sideEffectCount: sideEffects.length,
      fileChangeCount,
      commandCount,
      artifactCount,
      changedFiles,
      commands,
      sideEffectSummary,
    },
    ownership,
    controls: [
      'Review changed files and task evidence before approving the run.',
      'Use takeover to claim workflow ownership for this run scope.',
      'Release workflow ownership after review is done.',
    ],
    current:
      changedFiles.length > 0
        ? `Run review found ${changedFiles.length} changed file(s) and ${taskEvents.length} task event(s).`
        : `Run review found ${taskEvents.length} task event(s) and no changed files yet.`,
    statusTone,
    evidenceRefs: [
      'src/server/agent-runner.ts',
      'src/server/task-event-service.ts',
      'src/server/task-status-report.ts',
      'src/server/side-effect-ledger-service.ts',
      'src/server/workflow-ownership-service.ts',
    ],
  }
}

export async function getLatestPaacRunReviewSummary(): Promise<PaacRunReviewSummary> {
  const latestRun = await db.query.agentRuns.findFirst({
    orderBy: [desc(schema.agentRuns.startedAt)],
  })
  if (!latestRun) {
    return {
      runId: 'latest',
      projectId: null,
      projectName: null,
      conversationId: null,
      agentId: null,
      agentName: null,
      status: 'missing',
      error: 'Run not found',
      startedAt: null,
      finishedAt: null,
      taskStatusReport: null,
      evidence: emptyEvidence(),
      ownership: null,
      controls: ['Create a run before trying to review it.'],
      current: 'Run not found.',
      statusTone: 'fail',
      evidenceRefs: ['src/server/agent-runner.ts', 'src/db/schema.ts'],
    }
  }
  return getPaacRunReviewSummary(latestRun.id)
}

export async function getLatestProjectPaacRunReviewSummary(projectId: string): Promise<PaacRunReviewSummary> {
  const project = await getProject(projectId)
  if (!project) {
    return {
      runId: `project:${projectId}:latest`,
      projectId: null,
      projectName: null,
      conversationId: null,
      agentId: null,
      agentName: null,
      status: 'missing',
      error: 'Project not found',
      startedAt: null,
      finishedAt: null,
      taskStatusReport: null,
      evidence: emptyEvidence(),
      ownership: null,
      controls: ['Create a project before trying to review its runs.'],
      current: 'Project not found.',
      statusTone: 'fail',
      evidenceRefs: ['src/server/project-service.ts', 'src/db/schema.ts'],
    }
  }

  const latestRun = await db
    .select({ id: schema.agentRuns.id })
    .from(schema.agentRuns)
    .innerJoin(schema.conversations, eq(schema.agentRuns.conversationId, schema.conversations.id))
    .where(eq(schema.conversations.projectId, projectId))
    .orderBy(desc(schema.agentRuns.startedAt))
    .limit(1)
    .get()

  if (!latestRun) {
    return {
      runId: `project:${projectId}:latest`,
      projectId: project.id,
      projectName: project.name,
      conversationId: project.primaryConversationId ?? null,
      agentId: null,
      agentName: null,
      status: 'missing',
      error: 'Run not found',
      startedAt: null,
      finishedAt: null,
      taskStatusReport: null,
      evidence: emptyEvidence(),
      ownership: null,
      controls: ['Create and finish a run before trying to review it.'],
      current: 'No run found for this project yet.',
      statusTone: 'fail',
      evidenceRefs: ['src/server/agent-runner.ts', 'src/db/schema.ts', 'src/server/project-service.ts'],
    }
  }

  return getPaacRunReviewSummary(latestRun.id)
}

export async function takeoverRunReview(runId: string, ownerId: string): Promise<PaacRunReviewSummary> {
  const summary = await getPaacRunReviewSummary(runId)
  if (!summary.projectId) {
    throw new PaacRunReviewError(`Project not found for run: ${runId}`, 'PAAC_RUN_REVIEW_NOT_FOUND', 404)
  }
  await claimWorkflowOwnership(summary.projectId, {
    scopeType: 'workflow',
    scopeKey: runId,
    ownerId,
    ownerKind: 'system',
    leaseMs: 5 * 60_000,
    reason: `run review takeover for ${runId}`,
    forceTakeover: true,
  })
  return getPaacRunReviewSummary(runId)
}

export async function releaseRunReview(runId: string, ownerId: string): Promise<PaacRunReviewSummary> {
  const summary = await getPaacRunReviewSummary(runId)
  if (!summary.projectId) {
    throw new PaacRunReviewError(`Project not found for run: ${runId}`, 'PAAC_RUN_REVIEW_NOT_FOUND', 404)
  }
  const ownership = summary.ownership
  if (!ownership) {
    throw new PaacRunReviewError(`Run ownership not found: ${runId}`, 'PAAC_RUN_REVIEW_NOT_FOUND', 404)
  }
  await releaseWorkflowOwnership(summary.projectId, {
    scopeType: 'workflow',
    scopeKey: runId,
    ownerId,
    ownerKind: 'system',
    reason: `run review release for ${runId}`,
    expectedEpoch: ownership.epoch,
    expectedFencingToken: ownership.fencingToken,
  })
  return getPaacRunReviewSummary(runId)
}

async function getProjectForConversation(conversationId: string): Promise<ProjectRow | null> {
  const conversation = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, conversationId),
  })
  if (!conversation?.projectId) return null
  return (await getProject(conversation.projectId)) ?? null
}

function uniqueStrings(values: string[]): string[] {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)))
}

function emptyEvidence(): PaacRunReviewEvidence {
  return {
    taskEventCount: 0,
    sideEffectCount: 0,
    fileChangeCount: 0,
    commandCount: 0,
    artifactCount: 0,
    changedFiles: [],
    commands: [],
    sideEffectSummary: summarizeSideEffects([]),
  }
}
