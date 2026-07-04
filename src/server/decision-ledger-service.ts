import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { DecisionLedgerEntryRow } from '@/db/schema'
import { newId } from '@/server/ids'

import { appendProjectEventInTransaction } from './paac-event-service'

export type DecisionLedgerCategory = DecisionLedgerEntryRow['category']
export type DecisionLedgerRiskLevel = DecisionLedgerEntryRow['riskLevel']
export type DecisionLedgerStatus = DecisionLedgerEntryRow['decisionStatus']

export class DecisionLedgerServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'DECISION_LEDGER_NOT_FOUND'
      | 'DECISION_LEDGER_PROJECT_NOT_FOUND'
      | 'DECISION_LEDGER_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'DecisionLedgerServiceError'
  }
}

export interface CreateDecisionLedgerEntryInput {
  title: string
  category: DecisionLedgerCategory
  authorityBoundary: string
  ownerId: string
  riskLevel: DecisionLedgerRiskLevel
  evidence?: string[]
  rollbackPlan: string
  escalationTier?: number
  decisionStatus?: DecisionLedgerStatus
  decisionReason?: string | null
}

export interface UpdateDecisionLedgerEntryInput {
  expectedVersion: number
  decisionStatus: Extract<DecisionLedgerStatus, 'APPROVED' | 'DELEGATED' | 'ESCALATED'>
  decisionReason?: string | null
}

export interface DecisionLedgerReadiness {
  status: 'BLOCKED' | 'READY'
  reason: string | null
  totalEntries: number
  highRiskEntries: number
  missingEvidenceEntries: number
}

export async function listDecisionLedgerEntries(projectId: string): Promise<DecisionLedgerEntryRow[]> {
  return db.query.decisionLedgerEntries.findMany({
    where: eq(schema.decisionLedgerEntries.projectId, projectId),
    orderBy: [desc(schema.decisionLedgerEntries.createdAt)],
  })
}

export async function createDecisionLedgerEntry(
  projectId: string,
  input: CreateDecisionLedgerEntryInput,
): Promise<DecisionLedgerEntryRow> {
  const normalized = normalizeDecisionLedgerInput(input)
  const now = Date.now()
  const id = newId('dcl')

  db.transaction((tx) => {
    const project = tx.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get()
    if (!project) {
      throw new DecisionLedgerServiceError(
        `Project not found: ${projectId}`,
        'DECISION_LEDGER_PROJECT_NOT_FOUND',
      )
    }

    tx.insert(schema.decisionLedgerEntries)
      .values({
        id,
        projectId,
        title: normalized.title,
        category: normalized.category,
        authorityBoundary: normalized.authorityBoundary,
        ownerId: normalized.ownerId,
        riskLevel: normalized.riskLevel,
        evidence: normalized.evidence,
        rollbackPlan: normalized.rollbackPlan,
        escalationTier: normalized.escalationTier,
        decisionStatus: normalized.decisionStatus,
        decisionReason: normalized.decisionReason,
        version: 1,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    appendProjectEventInTransaction(tx, {
      projectId,
      type: 'decision_ledger.recorded',
      actorType: 'system',
      payload: {
        decisionId: id,
        title: normalized.title,
        category: normalized.category,
        ownerId: normalized.ownerId,
        riskLevel: normalized.riskLevel,
        escalationTier: normalized.escalationTier,
      },
      idempotencyKey: `decision_ledger.recorded:${projectId}:${id}`,
    })
  })

  return requireDecisionLedgerEntry(id)
}

export async function updateDecisionLedgerEntry(
  id: string,
  input: UpdateDecisionLedgerEntryInput,
  projectId?: string,
): Promise<DecisionLedgerEntryRow> {
  const current = await requireDecisionLedgerEntry(id)
  if (projectId !== undefined && current.projectId !== projectId) {
    throw new DecisionLedgerServiceError(`Decision ledger entry not found: ${id}`, 'DECISION_LEDGER_NOT_FOUND')
  }
  if (!Number.isInteger(input.expectedVersion) || input.expectedVersion !== current.version) {
    throw new DecisionLedgerServiceError('DECISION_LEDGER_VERSION_CONFLICT', 'DECISION_LEDGER_INVALID_INPUT')
  }

  const decisionReason = normalizeOptionalString(input.decisionReason)
  if (input.decisionStatus === 'ESCALATED' && !decisionReason) {
    throw new DecisionLedgerServiceError(
      'Escalated decisions require a reason',
      'DECISION_LEDGER_INVALID_INPUT',
    )
  }

  const now = Date.now()
  await db.transaction((tx) => {
    tx
      .update(schema.decisionLedgerEntries)
      .set({
        decisionStatus: input.decisionStatus,
        decisionReason,
        version: current.version + 1,
        updatedAt: now,
      })
      .where(eq(schema.decisionLedgerEntries.id, id))
      .run()

    appendProjectEventInTransaction(tx, {
      projectId: current.projectId,
      type: 'decision_ledger.updated',
      actorType: 'system',
      payload: {
        decisionId: id,
        status: input.decisionStatus,
        decisionReason,
        expectedVersion: input.expectedVersion,
      },
      idempotencyKey: `decision_ledger.updated:${id}:${current.version}`,
    })
  })

  return requireDecisionLedgerEntry(id)
}

export async function getDecisionLedgerReadiness(projectId: string): Promise<DecisionLedgerReadiness> {
  const entries = await listDecisionLedgerEntries(projectId)
  return summarizeDecisionLedger(entries)
}

export function summarizeDecisionLedger(entries: DecisionLedgerEntryRow[]): DecisionLedgerReadiness {
  const highRiskEntries = entries.filter((entry) => entry.riskLevel === 'high')
  const missingEvidenceEntries = highRiskEntries.filter((entry) => normalizeEvidence(entry.evidence).length === 0)

  if (entries.length === 0) {
    return {
      status: 'BLOCKED',
      reason: 'Decision ledger is empty',
      totalEntries: 0,
      highRiskEntries: 0,
      missingEvidenceEntries: 0,
    }
  }

  if (missingEvidenceEntries.length > 0) {
    return {
      status: 'BLOCKED',
      reason: `High-risk decisions require evidence: ${missingEvidenceEntries.map((entry) => entry.title).join(', ')}`,
      totalEntries: entries.length,
      highRiskEntries: highRiskEntries.length,
      missingEvidenceEntries: missingEvidenceEntries.length,
    }
  }

  return {
    status: 'READY',
    reason: null,
    totalEntries: entries.length,
    highRiskEntries: highRiskEntries.length,
    missingEvidenceEntries: 0,
  }
}

function normalizeDecisionLedgerInput(input: CreateDecisionLedgerEntryInput) {
  const title = normalizeRequired(input.title, 'title')
  const authorityBoundary = normalizeRequired(input.authorityBoundary, 'authorityBoundary')
  const ownerId = normalizeRequired(input.ownerId, 'ownerId')
  const rollbackPlan = normalizeRequired(input.rollbackPlan, 'rollbackPlan')
  const evidence = normalizeStringList(input.evidence ?? [])
  const escalationTier = Number.isInteger(input.escalationTier) && (input.escalationTier ?? 0) > 0 ? input.escalationTier! : 1
  const decisionStatus = input.decisionStatus ?? 'PROPOSED'
  const decisionReason = normalizeOptionalString(input.decisionReason)

  if (input.riskLevel === 'high' && evidence.length === 0) {
    throw new DecisionLedgerServiceError(
      'High-risk decisions require evidence',
      'DECISION_LEDGER_INVALID_INPUT',
    )
  }

  return {
    title,
    category: input.category,
    authorityBoundary,
    ownerId,
    riskLevel: input.riskLevel,
    evidence,
    rollbackPlan,
    escalationTier,
    decisionStatus,
    decisionReason,
  }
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
  if (!trimmed) throw new DecisionLedgerServiceError(`DECISION_LEDGER_INVALID_INPUT: ${field} is required`, 'DECISION_LEDGER_INVALID_INPUT')
  return trimmed
}

function normalizeEvidence(value: string[] | null | undefined): string[] {
  return normalizeStringList(value ?? [])
}

async function requireDecisionLedgerEntry(id: string): Promise<DecisionLedgerEntryRow> {
  const entry = await db.query.decisionLedgerEntries.findFirst({ where: eq(schema.decisionLedgerEntries.id, id) })
  if (!entry) throw new DecisionLedgerServiceError(`Decision ledger entry not found: ${id}`, 'DECISION_LEDGER_NOT_FOUND')
  return entry
}
