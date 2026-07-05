import { AppError } from './app-error'
import { getLatestProjectPaacRunReviewSummary } from './paac-run-review'
import { getProject } from './project-service'
import {
  compensateSideEffect,
  getSideEffectEntry,
  listRecoverableSideEffects,
  listSideEffects,
  summarizeSideEffects,
  type SideEffectCompensationKind,
  type SideEffectCompensationState,
  type SideEffectKind,
  type SideEffectState,
  SideEffectLedgerServiceError,
} from './side-effect-ledger-service'

export interface ProjectSideEffectLedgerEntry {
  id: string
  runId: string
  kind: SideEffectKind
  subject: string
  state: SideEffectState
  compensationState: SideEffectCompensationState
  compensationKind: SideEffectCompensationKind | null
  error: string | null
  affectedFile: string | null
  requestPath: string | null
  recoverable: boolean
  createdAt: number
  updatedAt: number
  appliedAt: number | null
  resolvedAt: number | null
  compensatedAt: number | null
}

export interface ProjectSideEffectLedgerSummary {
  projectId: string
  projectName: string | null
  conversationId: string | null
  runId: string | null
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  sideEffectSummary: ReturnType<typeof summarizeSideEffects>
  sideEffects: ProjectSideEffectLedgerEntry[]
  recoverableSideEffects: ProjectSideEffectLedgerEntry[]
  affectedFiles: string[]
}

export class ProjectSideEffectLedgerError extends AppError {}

export async function getProjectSideEffectLedgerSummary(projectId: string): Promise<ProjectSideEffectLedgerSummary> {
  const project = await getProject(projectId)
  if (!project) {
    throw new ProjectSideEffectLedgerError(`Project not found: ${projectId}`, 'PROJECT_SIDE_EFFECT_LEDGER_NOT_FOUND', 404)
  }

  const runReview = await getLatestProjectPaacRunReviewSummary(projectId)
  const conversationId = runReview.conversationId ?? project.primaryConversationId ?? null

  if (!conversationId) {
    return buildEmptySummary(project.id, project.name, null, runReview.runId)
  }

  const [sideEffects, recoverableSideEffects] = await Promise.all([
    listSideEffects(conversationId),
    listRecoverableSideEffects(conversationId),
  ])

  return buildSummary(project.id, project.name, conversationId, runReview.runId, sideEffects, recoverableSideEffects)
}

export async function recoverProjectSideEffect(
  projectId: string,
  effectId: string,
  reason: string,
): Promise<{ sideEffect: ProjectSideEffectLedgerEntry; summary: ProjectSideEffectLedgerSummary }> {
  const summary = await getProjectSideEffectLedgerSummary(projectId)
  let current
  try {
    current = await getSideEffectEntry(effectId)
  } catch (error) {
    if (error instanceof SideEffectLedgerServiceError) {
      throw new ProjectSideEffectLedgerError(
        error.message,
        mapSideEffectErrorCode(error.code),
        mapSideEffectErrorStatus(error.code),
      )
    }
    throw error
  }

  if (!summary.conversationId || current.conversationId !== summary.conversationId) {
    throw new ProjectSideEffectLedgerError(
      `Side effect not found for project ${projectId}: ${effectId}`,
      'PROJECT_SIDE_EFFECT_LEDGER_NOT_FOUND',
      404,
    )
  }

  try {
    const sideEffect = await compensateSideEffect(effectId, reason.trim() || 'manual recovery')
    return {
      sideEffect: mapSideEffectEntry(
        sideEffect,
        summary.recoverableSideEffects.some((entry) => entry.id === sideEffect.id),
      ),
      summary: await getProjectSideEffectLedgerSummary(projectId),
    }
  } catch (error) {
    if (error instanceof SideEffectLedgerServiceError) {
      throw new ProjectSideEffectLedgerError(
        error.message,
        mapSideEffectErrorCode(error.code),
        mapSideEffectErrorStatus(error.code),
      )
    }
    throw error
  }
}

function buildSummary(
  projectId: string,
  projectName: string | null,
  conversationId: string,
  runId: string | null,
  sideEffects: Awaited<ReturnType<typeof listSideEffects>>,
  recoverableSideEffects: Awaited<ReturnType<typeof listRecoverableSideEffects>>,
): ProjectSideEffectLedgerSummary {
  const normalizedSideEffects = sideEffects.map((entry) =>
    mapSideEffectEntry(entry, recoverableSideEffects.some((recoverable) => recoverable.id === entry.id)),
  )
  const normalizedRecoverable = normalizedSideEffects.filter((entry) => entry.recoverable)
  const affectedFiles = uniqueStrings(
    normalizedSideEffects.flatMap((entry) => (entry.affectedFile ? [entry.affectedFile] : [])),
  )
  const sideEffectSummary = summarizeSideEffects(sideEffects)
  const summaryTone: ProjectSideEffectLedgerSummary['status'] =
    normalizedRecoverable.length > 0 || sideEffects.some((entry) => entry.state === 'failed' || entry.compensationState === 'failed')
      ? 'warn'
      : 'pass'

  return {
    projectId,
    projectName,
    conversationId,
    runId,
    status: summaryTone,
    current:
      normalizedRecoverable.length > 0
        ? `${normalizedRecoverable.length} recoverable file write(s) remain for this project conversation.`
        : sideEffects.length > 0
          ? `Project side-effect ledger is clean for conversation ${conversationId}.`
          : `No side effects recorded yet for conversation ${conversationId}.`,
    controls: [
      'Compensate recoverable file writes before resuming the workspace.',
      'Review the affected files and compensation state before approving a run.',
      'Use the JSON route when you need to automate recovery from another surface.',
    ],
    evidence: [
      'src/server/project-side-effect-ledger.ts',
      'src/server/side-effect-ledger-service.ts',
      'src/app/api/projects/[id]/side-effects/route.ts',
      'src/server/paac-run-review.ts',
      'src/server/workspace-utils.ts',
    ],
    sideEffectSummary,
    sideEffects: normalizedSideEffects,
    recoverableSideEffects: normalizedRecoverable,
    affectedFiles,
  }
}

function buildEmptySummary(
  projectId: string,
  projectName: string | null,
  conversationId: string | null,
  runId: string | null,
): ProjectSideEffectLedgerSummary {
  return {
    projectId,
    projectName,
    conversationId,
    runId,
    status: 'warn',
    current: conversationId
      ? `No side effects recorded yet for conversation ${conversationId}.`
      : 'No conversation is available for this project yet.',
    controls: [
      'Bind a primary conversation before expecting side-effect recovery.',
      'Record file writes through the workspace tools so the ledger can capture compensation state.',
    ],
    evidence: [
      'src/server/project-side-effect-ledger.ts',
      'src/server/side-effect-ledger-service.ts',
      'src/app/api/projects/[id]/side-effects/route.ts',
    ],
    sideEffectSummary: summarizeSideEffects([]),
    sideEffects: [],
    recoverableSideEffects: [],
    affectedFiles: [],
  }
}

function mapSideEffectEntry(
  entry: Awaited<ReturnType<typeof listSideEffects>>[number],
  recoverable: boolean,
): ProjectSideEffectLedgerEntry {
  const requestPath = readRequestPath(entry.request)
  return {
    id: entry.id,
    runId: entry.runId,
    kind: entry.kind,
    subject: entry.subject,
    state: entry.state,
    compensationState: entry.compensationState,
    compensationKind: entry.compensationKind,
    error: entry.error,
    affectedFile: requestPath ?? (entry.kind === 'file_write' ? entry.subject : null),
    requestPath,
    recoverable,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    appliedAt: entry.appliedAt,
    resolvedAt: entry.resolvedAt,
    compensatedAt: entry.compensatedAt,
  }
}

function readRequestPath(request: Record<string, unknown>): string | null {
  const candidate = request.path
  return typeof candidate === 'string' && candidate.trim() ? candidate.trim() : null
}

function uniqueStrings(values: string[]): string[] {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)))
}

function mapSideEffectErrorCode(code: SideEffectLedgerServiceError['code']): string {
  switch (code) {
    case 'SIDE_EFFECT_LEDGER_NOT_FOUND':
      return 'PROJECT_SIDE_EFFECT_LEDGER_NOT_FOUND'
    case 'SIDE_EFFECT_LEDGER_INVALID_INPUT':
      return 'PROJECT_SIDE_EFFECT_LEDGER_INVALID_INPUT'
    case 'SIDE_EFFECT_LEDGER_WORKSPACE_NOT_FOUND':
      return 'PROJECT_SIDE_EFFECT_LEDGER_WORKSPACE_NOT_FOUND'
    case 'SIDE_EFFECT_LEDGER_COMPENSATION_UNSUPPORTED':
      return 'PROJECT_SIDE_EFFECT_LEDGER_COMPENSATION_UNSUPPORTED'
  }
}

function mapSideEffectErrorStatus(code: SideEffectLedgerServiceError['code']): number {
  switch (code) {
    case 'SIDE_EFFECT_LEDGER_NOT_FOUND':
    case 'SIDE_EFFECT_LEDGER_WORKSPACE_NOT_FOUND':
      return 404
    case 'SIDE_EFFECT_LEDGER_COMPENSATION_UNSUPPORTED':
      return 409
    case 'SIDE_EFFECT_LEDGER_INVALID_INPUT':
    default:
      return 400
  }
}
