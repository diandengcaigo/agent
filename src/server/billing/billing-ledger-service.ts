import { and, desc, eq, gte, lte } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { BillingBudgetRow, BillingCostRecordRow } from '@/db/schema'
import { newId } from '@/server/ids'

export type BillingBudgetPeriod = 'daily' | 'weekly' | 'monthly' | 'quarterly'

export interface BillingBudgetView {
  id: string
  projectId: string
  name: string
  limitMicros: number
  limitDisplay: string
  usedMicros: number
  usedDisplay: string
  usagePercent: number
  period: BillingBudgetPeriod
  alertThreshold: number
  enabled: boolean
  createdAt: number
  updatedAt: number
}

export interface BillingCostRecordView {
  id: string
  projectId: string
  provider: string
  model: string
  tokensInput: number
  tokensOutput: number
  costMicros: number
  currency: string
  timestamp: number
}

export interface BillingCostSummary {
  totalCostMicros: number
  totalCostDisplay: string
  totalTokensInput: number
  totalTokensOutput: number
  totalTokens: number
  recordCount: number
}

export interface BillingCostListResponse {
  success: true
  costs: BillingCostRecordView[]
  summary: BillingCostSummary
}

export interface BillingBudgetListResponse {
  success: true
  budgets: BillingBudgetView[]
  total: number
}

export interface CreateBillingBudgetInput {
  projectId: string
  name: string
  limitMicros: number
  period: BillingBudgetPeriod
  alertThreshold: number
  enabled: boolean
}

export interface PatchBillingBudgetInput {
  id: string
  projectId?: string
  name?: string
  limitMicros?: number
  period?: BillingBudgetPeriod
  alertThreshold?: number
  enabled?: boolean
}

export class BillingLedgerError extends Error {
  constructor(
    message: string,
    public readonly code: 'BILLING_BUDGET_NOT_FOUND' | 'BILLING_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'BillingLedgerError'
  }
}

export async function listBillingBudgets(projectId?: string): Promise<BillingBudgetListResponse> {
  const rows = await db.query.billingBudgets.findMany({
    where: projectId ? eq(schema.billingBudgets.projectId, projectId) : undefined,
    orderBy: [desc(schema.billingBudgets.updatedAt)],
  })

  const budgets = rows.map(normalizeBudgetRow)

  return {
    success: true,
    budgets,
    total: budgets.length,
  }
}

export async function createBillingBudget(input: CreateBillingBudgetInput): Promise<BillingBudgetView> {
  if (input.alertThreshold < 0 || input.alertThreshold > 100) {
    throw new BillingLedgerError('Field "alertThreshold" must be between 0 and 100', 'BILLING_INVALID_INPUT')
  }

  const now = Date.now()
  const [row] = await db
    .insert(schema.billingBudgets)
    .values({
      id: newId('bud'),
      projectId: input.projectId,
      name: input.name.trim(),
      limitMicros: input.limitMicros,
      usedMicros: 0,
      period: input.period,
      alertThreshold: input.alertThreshold,
      enabled: input.enabled,
      createdAt: now,
      updatedAt: now,
    })
    .returning()

  if (!row) {
    throw new BillingLedgerError('Budget was not returned by the budget ledger', 'BILLING_INVALID_INPUT')
  }

  return normalizeBudgetRow(row)
}

export async function patchBillingBudget(input: PatchBillingBudgetInput): Promise<BillingBudgetView> {
  const current = await db.query.billingBudgets.findFirst({
    where: eq(schema.billingBudgets.id, input.id),
  })
  if (!current) {
    throw new BillingLedgerError(`Budget not found: ${input.id}`, 'BILLING_BUDGET_NOT_FOUND')
  }

  if (input.alertThreshold !== undefined && (input.alertThreshold < 0 || input.alertThreshold > 100)) {
    throw new BillingLedgerError('Field "alertThreshold" must be between 0 and 100', 'BILLING_INVALID_INPUT')
  }

  const limitMicros = input.limitMicros ?? current.limitMicros
  const [row] = await db
    .update(schema.billingBudgets)
    .set({
      projectId: input.projectId ?? current.projectId,
      name: input.name !== undefined ? input.name.trim() : current.name,
      limitMicros,
      period: input.period ?? current.period,
      alertThreshold: input.alertThreshold ?? current.alertThreshold,
      enabled: input.enabled ?? current.enabled,
      updatedAt: Date.now(),
    })
    .where(eq(schema.billingBudgets.id, input.id))
    .returning()

  if (!row) {
    throw new BillingLedgerError(`Budget not found: ${input.id}`, 'BILLING_BUDGET_NOT_FOUND')
  }

  return normalizeBudgetRow(row)
}

export async function listBillingCosts(query: {
  projectId?: string | null
  from?: string | null
  to?: string | null
} = {}): Promise<BillingCostListResponse> {
  const conditions = []

  if (query.projectId) {
    conditions.push(eq(schema.billingCostRecords.projectId, query.projectId))
  }

  const fromMs = parseDate(query.from)
  if (fromMs !== null) {
    conditions.push(gte(schema.billingCostRecords.timestamp, fromMs))
  }

  const toMs = parseDate(query.to)
  if (toMs !== null) {
    conditions.push(lte(schema.billingCostRecords.timestamp, toMs))
  }

  const rows = await db.query.billingCostRecords.findMany({
    where: conditions.length > 0 ? and(...conditions) : undefined,
    orderBy: [desc(schema.billingCostRecords.timestamp)],
  })

  const costs = rows.map(normalizeCostRow)
  const totalCostMicros = costs.reduce((sum, row) => sum + row.costMicros, 0)
  const totalTokensInput = costs.reduce((sum, row) => sum + row.tokensInput, 0)
  const totalTokensOutput = costs.reduce((sum, row) => sum + row.tokensOutput, 0)

  return {
    success: true,
    costs,
    summary: {
      totalCostMicros,
      totalCostDisplay: microsToDisplay(totalCostMicros),
      totalTokensInput,
      totalTokensOutput,
      totalTokens: totalTokensInput + totalTokensOutput,
      recordCount: costs.length,
    },
  }
}

function normalizeBudgetRow(row: BillingBudgetRow): BillingBudgetView {
  return {
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    limitMicros: row.limitMicros,
    limitDisplay: microsToDisplay(row.limitMicros),
    usedMicros: row.usedMicros,
    usedDisplay: microsToDisplay(row.usedMicros),
    usagePercent: row.limitMicros > 0 ? Math.min(100, (row.usedMicros / row.limitMicros) * 100) : 0,
    period: row.period,
    alertThreshold: row.alertThreshold,
    enabled: row.enabled,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function normalizeCostRow(row: BillingCostRecordRow): BillingCostRecordView {
  return {
    id: row.id,
    projectId: row.projectId,
    provider: row.provider,
    model: row.model,
    tokensInput: row.tokensInput,
    tokensOutput: row.tokensOutput,
    costMicros: row.costMicros,
    currency: row.currency,
    timestamp: row.timestamp,
  }
}

function microsToDisplay(micros: number): string {
  return `$${(micros / 1_000_000).toFixed(6)}`
}

function parseDate(value?: string | null): number | null {
  if (!value) return null
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? parsed : null
}
