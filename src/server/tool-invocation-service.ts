import { desc, eq } from 'drizzle-orm'
import { createHash } from 'node:crypto'

import { db, schema } from '@/db/client'
import type { ToolInvocationInsert, ToolInvocationRow } from '@/db/schema'
import { newToolInvocationId } from '@/server/ids'
import type { ToolPolicy } from '@/server/tool-policy'
import type { ToolResult } from '@/server/tools/types'

export interface StartToolInvocationInput {
  projectId?: string | null
  conversationId: string
  runId: string
  agentId: string
  toolName: string
  riskLevel: ToolPolicy['riskLevel']
  approvalId?: string | null
  input: unknown
}

export interface FinishToolInvocationInput {
  status: ToolInvocationRow['status']
  receipt: Record<string, unknown>
  output?: unknown
  errorJson?: Record<string, unknown> | null
}

export function stableToolInvocationHash(input: Record<string, unknown>): string {
  return createHash('sha256').update(stableStringify(input)).digest('hex')
}

export async function listToolInvocationsByProject(
  projectId: string,
  limit = 50,
): Promise<ToolInvocationRow[]> {
  return await db.query.toolInvocations.findMany({
    where: eq(schema.toolInvocations.projectId, projectId),
    orderBy: [desc(schema.toolInvocations.startedAt)],
    limit,
  })
}

export async function listToolInvocationsByConversation(
  conversationId: string,
  limit = 50,
): Promise<ToolInvocationRow[]> {
  return await db.query.toolInvocations.findMany({
    where: eq(schema.toolInvocations.conversationId, conversationId),
    orderBy: [desc(schema.toolInvocations.startedAt)],
    limit,
  })
}

export async function recordToolInvocationStart(input: StartToolInvocationInput): Promise<ToolInvocationRow> {
  const now = Date.now()
  const row: ToolInvocationInsert = {
    id: newToolInvocationId(),
    projectId: input.projectId ?? null,
    conversationId: input.conversationId,
    runId: input.runId,
    agentId: input.agentId,
    toolName: input.toolName,
    status: 'running',
    riskLevel: input.riskLevel,
    approvalId: input.approvalId ?? null,
    input: input.input,
    inputHash: stableToolInvocationHash({
      projectId: input.projectId ?? null,
      conversationId: input.conversationId,
      runId: input.runId,
      agentId: input.agentId,
      toolName: input.toolName,
      input: input.input,
    }),
    receipt: null,
    output: null,
    outputHash: null,
    errorJson: null,
    createdAt: now,
    startedAt: now,
    finishedAt: null,
    updatedAt: now,
  }

  db.insert(schema.toolInvocations).values(row).run()
  const inserted = await db.query.toolInvocations.findFirst({ where: eq(schema.toolInvocations.id, row.id) })
  if (!inserted) {
    throw new Error(`Tool invocation insert returned no row: ${row.id}`)
  }
  return inserted
}

export async function recordToolInvocationFinish(
  id: string,
  input: FinishToolInvocationInput,
): Promise<ToolInvocationRow> {
  const now = Date.now()
  const update: Partial<ToolInvocationInsert> = {
    status: input.status,
    receipt: input.receipt,
    output: input.output ?? null,
    outputHash:
      input.status === 'complete' && input.output !== undefined
        ? stableToolInvocationHash({ output: input.output })
        : null,
    errorJson: input.errorJson ?? null,
    finishedAt: now,
    updatedAt: now,
  }

  db.update(schema.toolInvocations).set(update).where(eq(schema.toolInvocations.id, id)).run()
  const updated = await db.query.toolInvocations.findFirst({ where: eq(schema.toolInvocations.id, id) })
  if (!updated) {
    throw new Error(`Tool invocation update returned no row: ${id}`)
  }
  return updated
}

export function buildToolReceipt(
  invocation: ToolInvocationRow,
  result: ToolResult,
  extra: Partial<Record<string, unknown>> = {},
  status: ToolInvocationRow['status'] = invocation.status,
): Record<string, unknown> {
  const now = Date.now()
  return {
    invocationId: invocation.id,
    toolName: invocation.toolName,
    status,
    riskLevel: invocation.riskLevel,
    approvalId: invocation.approvalId ?? null,
    startedAt: invocation.startedAt,
    finishedAt: invocation.finishedAt ?? now,
    durationMs: (invocation.finishedAt ?? now) - invocation.startedAt,
    inputHash: invocation.inputHash,
    ...extra,
    resultOk: result.ok,
  }
}

function stableStringify(value: unknown): string {
  return JSON.stringify(normalizeJsonValue(value))
}

function normalizeJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => normalizeJsonValue(item))
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a.localeCompare(b),
    )
    return Object.fromEntries(entries.map(([key, entry]) => [key, normalizeJsonValue(entry)]))
  }
  if (value instanceof Date) return value.toISOString()
  return value
}
