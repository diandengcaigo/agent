import { and, desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { SideEffectLedgerEntryRow } from '@/db/schema'
import { newId } from '@/server/ids'
import { getAgentWorkspacePathAllowlist } from '@/server/agent-workspace-policy'
import { getWorkspaceForConversation, writeFileInWorkspace } from '@/server/fs-service'
import { assertPathWithinWorkspaceAllowlist } from '@/server/workspace-utils'

export type SideEffectKind = SideEffectLedgerEntryRow['kind']
export type SideEffectState = SideEffectLedgerEntryRow['state']
export type SideEffectCompensationState = SideEffectLedgerEntryRow['compensationState']
export type SideEffectCompensationKind = NonNullable<SideEffectLedgerEntryRow['compensationKind']>

export class SideEffectLedgerServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'SIDE_EFFECT_LEDGER_NOT_FOUND'
      | 'SIDE_EFFECT_LEDGER_INVALID_INPUT'
      | 'SIDE_EFFECT_LEDGER_WORKSPACE_NOT_FOUND'
      | 'SIDE_EFFECT_LEDGER_COMPENSATION_UNSUPPORTED',
  ) {
    super(message)
    this.name = 'SideEffectLedgerServiceError'
  }
}

export interface RecordSideEffectIntentInput {
  conversationId: string
  runId: string
  agentId?: string | null
  kind: SideEffectKind
  subject: string
  request: Record<string, unknown>
  idempotencyKey?: string | null
  compensationKind?: SideEffectCompensationKind | null
}

export interface SideEffectSummary {
  total: number
  pending: number
  applied: number
  rejected: number
  failed: number
  compensated: number
  aborted: number
  recoverable: number
}

export async function listSideEffects(conversationId: string): Promise<SideEffectLedgerEntryRow[]> {
  return db.query.sideEffectLedgerEntries.findMany({
    where: eq(schema.sideEffectLedgerEntries.conversationId, conversationId),
    orderBy: [desc(schema.sideEffectLedgerEntries.createdAt)],
  })
}

export async function listRunSideEffects(runId: string): Promise<SideEffectLedgerEntryRow[]> {
  return db.query.sideEffectLedgerEntries.findMany({
    where: eq(schema.sideEffectLedgerEntries.runId, runId),
    orderBy: [desc(schema.sideEffectLedgerEntries.createdAt)],
  })
}

export async function listRecoverableSideEffects(
  conversationId: string,
): Promise<SideEffectLedgerEntryRow[]> {
  const sideEffects = await listSideEffects(conversationId)
  return sideEffects.filter((entry) => isRecoverableSideEffect(entry))
}

export function summarizeSideEffects(entries: SideEffectLedgerEntryRow[]): SideEffectSummary {
  const summary: SideEffectSummary = {
    total: entries.length,
    pending: 0,
    applied: 0,
    rejected: 0,
    failed: 0,
    compensated: 0,
    aborted: 0,
    recoverable: 0,
  }

  for (const entry of entries) {
    summary[entry.state] += 1
    if (isRecoverableSideEffect(entry)) summary.recoverable += 1
  }

  return summary
}

export async function recordSideEffectIntent(
  input: RecordSideEffectIntentInput,
): Promise<SideEffectLedgerEntryRow> {
  const normalized = normalizeRecordInput(input)
  const now = Date.now()

  return db.transaction((tx) => {
    if (normalized.idempotencyKey) {
      const existing = tx
        .select()
        .from(schema.sideEffectLedgerEntries)
        .where(
          and(
            eq(schema.sideEffectLedgerEntries.runId, normalized.runId),
            eq(schema.sideEffectLedgerEntries.idempotencyKey, normalized.idempotencyKey),
          ),
        )
        .get()
      if (existing) return existing
    }

    const id = newId('sfx')
    tx
      .insert(schema.sideEffectLedgerEntries)
      .values({
        id,
        conversationId: normalized.conversationId,
        runId: normalized.runId,
        agentId: normalized.agentId,
        kind: normalized.kind,
        subject: normalized.subject,
        idempotencyKey: normalized.idempotencyKey,
        state: 'pending',
        compensationState: normalized.compensationKind === 'manual' ? 'unsupported' : 'none',
        compensationKind: normalized.compensationKind,
        request: normalized.request,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    const inserted = tx
      .select()
      .from(schema.sideEffectLedgerEntries)
      .where(eq(schema.sideEffectLedgerEntries.id, id))
      .get()
    if (!inserted) throw new SideEffectLedgerServiceError('Side effect insert returned no row', 'SIDE_EFFECT_LEDGER_INVALID_INPUT')
    return inserted
  })
}

export async function markSideEffectApplied(
  id: string,
  input?: {
    result?: Record<string, unknown> | null
    compensationKind?: SideEffectCompensationKind | null
  },
): Promise<SideEffectLedgerEntryRow> {
  return updateSideEffectEntry(id, (current, now) => ({
    state: 'applied',
    result: input?.result ?? current.result ?? null,
    error: null,
    compensationState:
      input?.compensationKind === 'manual'
        ? 'unsupported'
        : current.compensationState === 'unsupported'
          ? 'unsupported'
          : isRestoreFileCompensation(current)
            ? 'ready'
            : current.compensationState,
    compensationKind: input?.compensationKind ?? current.compensationKind,
    appliedAt: now,
    updatedAt: now,
    version: current.version + 1,
  }))
}

export async function markSideEffectRejected(
  id: string,
  reason: string,
): Promise<SideEffectLedgerEntryRow> {
  return updateSideEffectEntry(id, (current, now) => ({
    state: 'rejected',
    error: reason,
    resolvedAt: now,
    updatedAt: now,
    version: current.version + 1,
  }))
}

export async function markSideEffectFailed(
  id: string,
  error: string,
): Promise<SideEffectLedgerEntryRow> {
  return updateSideEffectEntry(id, (current, now) => ({
    state: 'failed',
    error,
    resolvedAt: now,
    updatedAt: now,
    version: current.version + 1,
  }))
}

export async function markSideEffectAborted(id: string): Promise<SideEffectLedgerEntryRow> {
  return updateSideEffectEntry(id, (current, now) => ({
    state: 'aborted',
    resolvedAt: now,
    updatedAt: now,
    version: current.version + 1,
  }))
}

export async function compensateSideEffect(
  id: string,
  reason: string,
): Promise<SideEffectLedgerEntryRow> {
  const current = await requireSideEffectEntry(id)
  if (!isRestoreFileCompensation(current)) {
    throw new SideEffectLedgerServiceError(
      'Compensation is only supported for file writes with old content',
      'SIDE_EFFECT_LEDGER_COMPENSATION_UNSUPPORTED',
    )
  }

  const workspace = await getWorkspaceForConversation(current.conversationId)
  if (!workspace) {
    throw new SideEffectLedgerServiceError(
      `Workspace not found for conversation ${current.conversationId}`,
      'SIDE_EFFECT_LEDGER_WORKSPACE_NOT_FOUND',
    )
  }

  const allowlist = current.agentId ? await getAgentWorkspacePathAllowlist(current.agentId) : []
  const path = readStringField(current.request, 'path')
  const oldContent = readStringField(current.request, 'oldContent')
  if (!path || oldContent === null) {
    throw new SideEffectLedgerServiceError(
      'Compensation payload is missing path or oldContent',
      'SIDE_EFFECT_LEDGER_INVALID_INPUT',
    )
  }

  const now = Date.now()
  const compensationRequest = {
    reason,
    path,
    restoredBytes: Buffer.byteLength(oldContent, 'utf8'),
  }

  try {
    writeFileInWorkspace(workspace, path, oldContent, allowlist)
  } catch (err) {
    return updateSideEffectEntry(id, (currentRow, timestamp) => ({
      compensationState: 'failed',
      compensationRequest,
      compensationResult: {
        error: err instanceof Error ? err.message : String(err),
      },
      resolvedAt: timestamp,
      updatedAt: timestamp,
      version: currentRow.version + 1,
    }))
  }

  return updateSideEffectEntry(id, (currentRow, timestamp) => ({
    state: 'compensated',
    compensationState: 'done',
    compensationRequest,
    compensationResult: {
      restoredPath: path,
      restoredBytes: Buffer.byteLength(oldContent, 'utf8'),
    },
    compensatedAt: timestamp,
    resolvedAt: timestamp,
    updatedAt: timestamp,
    version: currentRow.version + 1,
  }))
}

export async function getSideEffectEntry(id: string): Promise<SideEffectLedgerEntryRow> {
  return requireSideEffectEntry(id)
}

async function requireSideEffectEntry(id: string): Promise<SideEffectLedgerEntryRow> {
  const entry = await db.query.sideEffectLedgerEntries.findFirst({
    where: eq(schema.sideEffectLedgerEntries.id, id),
  })
  if (!entry) {
    throw new SideEffectLedgerServiceError(`Side effect not found: ${id}`, 'SIDE_EFFECT_LEDGER_NOT_FOUND')
  }
  return entry
}

function normalizeRecordInput(input: RecordSideEffectIntentInput): RecordSideEffectIntentInput {
  const conversationId = normalizeRequired(input.conversationId, 'conversationId')
  const runId = normalizeRequired(input.runId, 'runId')
  const kind = normalizeRequired(input.kind, 'kind') as SideEffectKind
  const subject = normalizeRequired(input.subject, 'subject')
  const idempotencyKey = normalizeOptionalString(input.idempotencyKey)
  const compensationKind = input.compensationKind ?? defaultCompensationKind(kind, input.request)

  return {
    conversationId,
    runId,
    agentId: normalizeOptionalString(input.agentId ?? null),
    kind,
    subject,
    request: input.request,
    idempotencyKey,
    compensationKind,
  }
}

function defaultCompensationKind(
  kind: SideEffectKind,
  request: Record<string, unknown>,
): SideEffectCompensationKind | null {
  if (kind === 'file_write') {
    return readStringField(request, 'oldContent') !== null ? 'restore_file' : 'manual'
  }
  return 'manual'
}

function isRestoreFileCompensation(entry: SideEffectLedgerEntryRow): boolean {
  return entry.kind === 'file_write' && readStringField(entry.request, 'oldContent') !== null
}

function readStringField(value: Record<string, unknown>, field: string): string | null {
  const candidate = value[field]
  return typeof candidate === 'string' ? candidate : null
}

function normalizeRequired(value: string | null | undefined, field: string): string {
  const trimmed = normalizeOptionalString(value)
  if (!trimmed) {
    throw new SideEffectLedgerServiceError(
      `SIDE_EFFECT_LEDGER_INVALID_INPUT: ${field} is required`,
      'SIDE_EFFECT_LEDGER_INVALID_INPUT',
    )
  }
  return trimmed
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function isRecoverableSideEffect(entry: SideEffectLedgerEntryRow): boolean {
  if (entry.kind !== 'file_write') return false
  if (entry.state === 'pending' && readStringField(entry.request, 'oldContent') !== null) return true
  if (entry.state === 'applied' && entry.compensationState === 'ready') return true
  if (entry.state === 'failed' && entry.compensationState === 'failed') return true
  return false
}

async function updateSideEffectEntry(
  id: string,
  buildPatch: (
    current: SideEffectLedgerEntryRow,
    now: number,
  ) => Record<string, unknown>,
): Promise<SideEffectLedgerEntryRow> {
  const current = await requireSideEffectEntry(id)
  const now = Date.now()
  const patch = buildPatch(current, now)
  await db.transaction((tx) => {
    const result = tx
      .update(schema.sideEffectLedgerEntries)
      .set(patch)
      .where(
        and(
          eq(schema.sideEffectLedgerEntries.id, id),
          eq(schema.sideEffectLedgerEntries.version, current.version),
        ),
      )
      .run()
    if (result.changes !== 1) {
      throw new SideEffectLedgerServiceError(
        'Side effect version conflict',
        'SIDE_EFFECT_LEDGER_INVALID_INPUT',
      )
    }
  })
  return requireSideEffectEntry(id)
}
