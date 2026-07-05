import { and, desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { EpistemicCalibrationEventRow, EpistemicLedgerEntryRow, ProjectRow } from '@/db/schema'
import { newId } from '@/server/ids'
import { appendProjectEventInTransaction } from './paac-event-service'

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type EpistemicKind = EpistemicLedgerEntryRow['kind']
export type EpistemicStatus = EpistemicLedgerEntryRow['status']
export type EpistemicOutcome = EpistemicLedgerEntryRow['observedOutcome']
export type EpistemicCalibrationState = EpistemicLedgerEntryRow['calibrationState']
export type EpistemicAssessmentState = EpistemicCalibrationEventRow['calibrationState']

export class EpistemicLedgerServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'EPISTEMIC_LEDGER_NOT_FOUND'
      | 'EPISTEMIC_LEDGER_PROJECT_NOT_FOUND'
      | 'EPISTEMIC_LEDGER_INVALID_INPUT'
      | 'EPISTEMIC_LEDGER_CONFLICT',
  ) {
    super(message)
    this.name = 'EpistemicLedgerServiceError'
  }
}

export interface RecordEpistemicEntryInput {
  subjectType: string
  subjectKey: string
  statement: string
  kind?: EpistemicKind
  confidence?: number
  evidence?: string[]
  rationale?: string | null
  unknownReason?: string | null
  status?: EpistemicStatus
  expectedVersion?: number
}

export interface CalibrateEpistemicEntryInput {
  outcome: 'confirmed' | 'disconfirmed' | 'mixed'
  observedConfidence?: number
  evidence?: string[]
  notes?: string | null
  expectedVersion?: number
}

export interface EpistemicLedgerSummary {
  total: number
  open: number
  resolved: number
  rejected: number
  facts: number
  assumptions: number
  unknowns: number
  hypotheses: number
  uncalibrated: number
  calibrated: number
  overconfident: number
  underconfident: number
  unknownRegistryCount: number
  meanCalibrationDelta: number | null
  epistemicHealth: 'green' | 'amber' | 'red'
  unknownSubjects: string[]
}

export interface EpistemicLedgerGraph {
  project: ProjectRow
  entries: EpistemicLedgerEntryRow[]
  calibrationEvents: EpistemicCalibrationEventRow[]
  summary: EpistemicLedgerSummary
}

export async function listEpistemicLedgerEntries(projectId: string): Promise<EpistemicLedgerEntryRow[]> {
  return db.query.epistemicLedgerEntries.findMany({
    where: eq(schema.epistemicLedgerEntries.projectId, projectId),
    orderBy: [desc(schema.epistemicLedgerEntries.createdAt)],
  })
}

export async function listEpistemicCalibrationEvents(projectId: string): Promise<EpistemicCalibrationEventRow[]> {
  return db.query.epistemicCalibrationEvents.findMany({
    where: eq(schema.epistemicCalibrationEvents.projectId, projectId),
    orderBy: [desc(schema.epistemicCalibrationEvents.createdAt)],
  })
}

export async function recordEpistemicEntry(
  projectId: string,
  input: RecordEpistemicEntryInput,
): Promise<EpistemicLedgerEntryRow> {
  const normalized = normalizeRecordInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get()
    if (!project) {
      throw new EpistemicLedgerServiceError(
        `Project not found: ${projectId}`,
        'EPISTEMIC_LEDGER_PROJECT_NOT_FOUND',
      )
    }

    const current = tx
      .select()
      .from(schema.epistemicLedgerEntries)
      .where(
        and(
          eq(schema.epistemicLedgerEntries.projectId, projectId),
          eq(schema.epistemicLedgerEntries.subjectType, normalized.subjectType),
          eq(schema.epistemicLedgerEntries.subjectKey, normalized.subjectKey),
          eq(schema.epistemicLedgerEntries.statement, normalized.statement),
        ),
      )
      .get()

    if (current && normalized.expectedVersion !== undefined && normalized.expectedVersion !== current.version) {
      throw new EpistemicLedgerServiceError('EPISTEMIC_LEDGER_CONFLICT', 'EPISTEMIC_LEDGER_CONFLICT')
    }

    const calibrationState = current?.calibrationState ?? 'uncalibrated'
    const row = {
      id: current?.id ?? newId('epi'),
      projectId,
      subjectType: normalized.subjectType,
      subjectKey: normalized.subjectKey,
      statement: normalized.statement,
      kind: normalized.kind,
      status: normalized.status,
      confidence: normalized.confidence,
      calibrationState,
      evidence: normalized.evidence,
      rationale: normalized.rationale,
      unknownReason: normalized.unknownReason,
      observedOutcome: current?.observedOutcome ?? 'unknown',
      calibrationDelta: current?.calibrationDelta ?? null,
      calibratedAt: current?.calibratedAt ?? null,
      resolvedAt: current?.resolvedAt ?? null,
      version: current ? current.version + 1 : 1,
      createdAt: current?.createdAt ?? now,
      updatedAt: now,
    }

    if (current) {
      tx
        .update(schema.epistemicLedgerEntries)
        .set({
          kind: row.kind,
          status: row.status,
          confidence: row.confidence,
          calibrationState: row.calibrationState,
          evidence: row.evidence,
          rationale: row.rationale,
          unknownReason: row.unknownReason,
          version: row.version,
          updatedAt: row.updatedAt,
        })
        .where(eq(schema.epistemicLedgerEntries.id, current.id))
        .run()
    } else {
      tx.insert(schema.epistemicLedgerEntries).values(row).run()
    }

    appendProjectEventInTransaction(tx, {
      projectId,
      type: current ? 'epistemic_ledger.updated' : 'epistemic_ledger.recorded',
      actorType: 'system',
      payload: {
        subjectType: row.subjectType,
        subjectKey: row.subjectKey,
        statement: row.statement,
        kind: row.kind,
        status: row.status,
        confidence: row.confidence,
        evidence: row.evidence,
        unknownReason: row.unknownReason,
      },
      idempotencyKey: `epistemic_ledger:${projectId}:${row.subjectType}:${row.subjectKey}:${row.statement}:${row.version}`,
    })

    return requireEntryRow(tx, row.id)
  })
}

export async function calibrateEpistemicEntry(
  entryId: string,
  input: CalibrateEpistemicEntryInput,
  projectId?: string,
): Promise<EpistemicCalibrationEventRow> {
  const normalized = normalizeCalibrationInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    const current = tx.select().from(schema.epistemicLedgerEntries).where(eq(schema.epistemicLedgerEntries.id, entryId)).get()
    if (!current) {
      throw new EpistemicLedgerServiceError(`Entry not found: ${entryId}`, 'EPISTEMIC_LEDGER_NOT_FOUND')
    }
    if (projectId !== undefined && current.projectId !== projectId) {
      throw new EpistemicLedgerServiceError(`Entry not found: ${entryId}`, 'EPISTEMIC_LEDGER_NOT_FOUND')
    }
    if (normalized.expectedVersion !== undefined && normalized.expectedVersion !== current.version) {
      throw new EpistemicLedgerServiceError('EPISTEMIC_LEDGER_CONFLICT', 'EPISTEMIC_LEDGER_CONFLICT')
    }

    const observedConfidence = normalized.observedConfidence ?? outcomeConfidence(normalized.outcome)
    const delta = observedConfidence - current.confidence
    const calibrationState = classifyCalibrationDelta(delta)
    const resolved = normalized.outcome === 'mixed' ? current.status : 'resolved'

    tx
      .update(schema.epistemicLedgerEntries)
      .set({
        observedOutcome: normalized.outcome,
        calibrationState,
        calibrationDelta: delta,
        calibratedAt: now,
        resolvedAt: normalized.outcome === 'mixed' ? current.resolvedAt : now,
        status: resolved,
        version: current.version + 1,
        updatedAt: now,
      })
      .where(eq(schema.epistemicLedgerEntries.id, current.id))
      .run()

    const id = newId('epc')
    tx.insert(schema.epistemicCalibrationEvents)
      .values({
        id,
        projectId: current.projectId,
        entryId: current.id,
        outcome: normalized.outcome,
        expectedConfidence: current.confidence,
        observedConfidence,
        delta,
        calibrationState,
        evidence: normalized.evidence,
        notes: normalized.notes,
        version: 1,
        createdAt: now,
      })
      .run()

    appendProjectEventInTransaction(tx, {
      projectId: current.projectId,
      type: 'epistemic_ledger.calibrated',
      actorType: 'system',
      payload: {
        entryId: current.id,
        outcome: normalized.outcome,
        expectedConfidence: current.confidence,
        observedConfidence,
        delta,
        calibrationState,
      },
      idempotencyKey: `epistemic_ledger.calibrated:${current.id}:${current.version}`,
    })

    const inserted = tx
      .select()
      .from(schema.epistemicCalibrationEvents)
      .where(eq(schema.epistemicCalibrationEvents.id, id))
      .get()
    if (!inserted) {
      throw new EpistemicLedgerServiceError('Epistemic calibration insert returned no row', 'EPISTEMIC_LEDGER_INVALID_INPUT')
    }
    return inserted
  })
}

export async function getEpistemicLedger(projectId: string): Promise<EpistemicLedgerGraph> {
  const [project, entries, calibrationEvents] = await Promise.all([
    requireProject(projectId),
    listEpistemicLedgerEntries(projectId),
    listEpistemicCalibrationEvents(projectId),
  ])
  return {
    project,
    entries,
    calibrationEvents,
    summary: summarizeEpistemicEntries(entries),
  }
}

export async function summarizeEpistemicLedger(projectId: string): Promise<EpistemicLedgerSummary> {
  return summarizeEpistemicEntries(await listEpistemicLedgerEntries(projectId))
}

export function summarizeEpistemicEntries(entries: EpistemicLedgerEntryRow[]): EpistemicLedgerSummary {
  const summary: EpistemicLedgerSummary = {
    total: entries.length,
    open: 0,
    resolved: 0,
    rejected: 0,
    facts: 0,
    assumptions: 0,
    unknowns: 0,
    hypotheses: 0,
    uncalibrated: 0,
    calibrated: 0,
    overconfident: 0,
    underconfident: 0,
    unknownRegistryCount: 0,
    meanCalibrationDelta: null,
    epistemicHealth: 'green',
    unknownSubjects: [],
  }

  let deltaSum = 0
  let deltaCount = 0

  for (const entry of entries) {
    summary[entry.status] += 1
    if (entry.kind === 'fact') summary.facts += 1
    if (entry.kind === 'assumption') summary.assumptions += 1
    if (entry.kind === 'unknown') summary.unknowns += 1
    if (entry.kind === 'hypothesis') summary.hypotheses += 1
    summary[entry.calibrationState] += 1
    if (entry.kind === 'unknown' && entry.status === 'open') {
      summary.unknownRegistryCount += 1
      summary.unknownSubjects.push(`${entry.subjectType}:${entry.subjectKey}`)
    }
    if (entry.calibrationDelta !== null && entry.calibrationDelta !== undefined) {
      deltaSum += entry.calibrationDelta
      deltaCount += 1
    }
  }

  summary.meanCalibrationDelta = deltaCount > 0 ? deltaSum / deltaCount : null

  if (summary.unknownRegistryCount > 0 || summary.overconfident > summary.calibrated) {
    summary.epistemicHealth = 'red'
  } else if (summary.assumptions > summary.calibrated) {
    summary.epistemicHealth = 'amber'
  }

  return summary
}

function requireEntryRow(tx: Transaction, id: string): EpistemicLedgerEntryRow {
  const row = tx.select().from(schema.epistemicLedgerEntries).where(eq(schema.epistemicLedgerEntries.id, id)).get()
  if (!row) {
    throw new EpistemicLedgerServiceError(`Entry not found: ${id}`, 'EPISTEMIC_LEDGER_NOT_FOUND')
  }
  return row
}

async function requireProject(projectId: string): Promise<ProjectRow> {
  const project = await db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) })
  if (!project) {
    throw new EpistemicLedgerServiceError(`Project not found: ${projectId}`, 'EPISTEMIC_LEDGER_PROJECT_NOT_FOUND')
  }
  return project
}

function normalizeRecordInput(input: RecordEpistemicEntryInput) {
  return {
    subjectType: normalizeRequired(input.subjectType, 'subjectType'),
    subjectKey: normalizeRequired(input.subjectKey, 'subjectKey'),
    statement: normalizeRequired(input.statement, 'statement'),
    kind: input.kind ?? 'unknown',
    confidence: normalizeConfidence(input.confidence),
    evidence: normalizeStringList(input.evidence ?? []),
    rationale: normalizeOptionalString(input.rationale),
    unknownReason: normalizeOptionalString(input.unknownReason),
    status: input.status ?? 'open',
    expectedVersion: input.expectedVersion,
  }
}

function normalizeCalibrationInput(input: CalibrateEpistemicEntryInput) {
  return {
    outcome: input.outcome,
    observedConfidence: input.observedConfidence,
    evidence: normalizeStringList(input.evidence ?? []),
    notes: normalizeOptionalString(input.notes),
    expectedVersion: input.expectedVersion,
  }
}

function normalizeStringList(values: string[]): string[] {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)))
}

function normalizeConfidence(value: number | undefined): number {
  const confidence = value ?? 50
  if (!Number.isInteger(confidence) || confidence < 0 || confidence > 100) {
    throw new EpistemicLedgerServiceError('confidence must be an integer between 0 and 100', 'EPISTEMIC_LEDGER_INVALID_INPUT')
  }
  return confidence
}

function normalizeRequired(value: string, field: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    throw new EpistemicLedgerServiceError(`${field} is required`, 'EPISTEMIC_LEDGER_INVALID_INPUT')
  }
  return trimmed
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function outcomeConfidence(outcome: 'confirmed' | 'disconfirmed' | 'mixed'): number {
  return outcome === 'confirmed' ? 100 : outcome === 'disconfirmed' ? 0 : 50
}

function classifyCalibrationDelta(delta: number): EpistemicAssessmentState {
  if (delta > 10) return 'underconfident'
  if (delta < -10) return 'overconfident'
  return 'calibrated'
}
