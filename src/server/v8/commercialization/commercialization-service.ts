import { and, desc, eq } from 'drizzle-orm'

import { getV8FeatureFlags } from '@/config/v8-features'
import { db, schema } from '@/db/client'
import { recordAuditEvent } from '@/server/audit-service'
import { listAuditEvents } from '@/server/audit-service'
import { newId } from '@/server/ids'

import { GET as getBillingCosts } from '@/app/api/billing/costs/route'
import { GET as getBillingBudgets, POST as postBillingBudget, PATCH as patchBillingBudget } from '@/app/api/billing/budgets/route'

type BillingRouteRequest = Parameters<typeof getBillingCosts>[0]

export type CommercializationRole = 'viewer' | 'member' | 'admin' | 'owner'

export interface CommercializationScope {
  organizationId: string
  projectId: string
  role: CommercializationRole
}

export interface CommercializationSettlementInput {
  meshRouteId?: string | null
  partnerName: string
  usageWindowStartAt: number
  usageWindowEndAt: number
  usageUnits: number
  currency?: string
  amountMicros: number
  invoiceNumber?: string | null
  evidenceRef?: string | null
  status?: 'draft' | 'issued' | 'pending' | 'settled' | 'disputed'
  disputedAt?: number | null
  settledAt?: number | null
}

export interface CommercializationSettlementPatchInput {
  id: string
  meshRouteId?: string | null
  partnerName?: string
  usageWindowStartAt?: number
  usageWindowEndAt?: number
  usageUnits?: number
  currency?: string
  amountMicros?: number
  invoiceNumber?: string | null
  evidenceRef?: string | null
  status?: 'draft' | 'issued' | 'pending' | 'settled' | 'disputed'
  disputedAt?: number | null
  settledAt?: number | null
}

export interface CommercializationBudgetInput {
  name: string
  limitMicros: number
  period: 'daily' | 'weekly' | 'monthly' | 'quarterly'
  alertThreshold?: number
  enabled?: boolean
}

export interface CommercializationBudgetPatchInput extends Partial<CommercializationBudgetInput> {
  id: string
}

export interface CommercializationView {
  scope: CommercializationScope
  settlements: Array<{
    id: string
    organizationId: string | null
    projectId: string | null
    partnerName: string
    meshRouteId: string | null
    status: string
    usageUnits: number
    currency: string
    amountMicros: number
    evidenceRef: string | null
    invoiceNumber: string | null
    disputedAt: number | null
    settledAt: number | null
    updatedAt: number
  }>
  costs: {
    success: boolean
    summary: {
      totalCostMicros: number
      totalCostDisplay: string
      totalTokensInput: number
      totalTokensOutput: number
      totalTokens: number
      recordCount: number
    }
    costs: Array<{
      id: string
      projectId: string
      provider: string
      model: string
      costMicros: number
      currency: string
      timestamp: number
    }>
  }
  budgets: {
    success: boolean
    total: number
    budgets: Array<{
      id: string
      projectId: string
      name: string
      limitDisplay: string
      usedDisplay: string
      usagePercent: number
      period: string
      enabled: boolean
    }>
  }
  summary: {
    settlementCount: number
    issuedSettlementCount: number
    totalCostMicros: number
    totalBudgetLimitMicros: number
    totalBudgetUsedMicros: number
    totalBudgetRemainingMicros: number
    totalBudgetUsagePercent: number
  }
  lineage: Array<{
    id: string
    kind: 'audit' | 'settlement'
    label: string
    detail: string
    createdAt: number
  }>
}

export interface CommercializationMutationResult {
  settlement?: {
    id: string
    organizationId: string | null
    projectId: string | null
    partnerName: string
    status: string
    evidenceRef: string | null
  }
  budget?: {
    id: string
    projectId: string
    name: string
    limitDisplay: string
    usedDisplay: string
    usagePercent: number
    period: string
    enabled: boolean
  }
  auditEventId: string
  evidenceRef: string
}

export async function getCommercializationView(scope: CommercializationScope): Promise<CommercializationView> {
  const settlements = await listCommercialSettlements(scope)
  const [costs, budgets, auditEvents] = await Promise.all([
    fetchCommercialCosts(scope.projectId),
    fetchCommercialBudgets(scope.projectId),
    listCommercialAuditEvents(scope.projectId),
  ])

  const summary = summarizeCommercialization(settlements, costs, budgets)
  const lineage = buildCommercializationLineage(settlements, auditEvents)

  return {
    scope,
    settlements,
    costs,
    budgets,
    summary,
    lineage,
  }
}

export function isCommercializationEnabled(): boolean {
  return getV8FeatureFlags().commercializationEnabled
}

export function isCommercializationWritesEnabled(): boolean {
  return getV8FeatureFlags().commercializationWrites
}

export async function listCommercialSettlements(scope: Partial<CommercializationScope>): Promise<CommercializationView['settlements']> {
  const conditions = []
  if (scope.organizationId) {
    conditions.push(eq(schema.settlementRecords.organizationId, scope.organizationId))
  }
  if (scope.projectId) {
    conditions.push(eq(schema.settlementRecords.projectId, scope.projectId))
  }

  const rows = await db.query.settlementRecords.findMany({
    where: conditions.length > 0 ? and(...conditions) : undefined,
    orderBy: [desc(schema.settlementRecords.updatedAt)],
    limit: 100,
  })

  return rows.map((row) => ({
    id: row.id,
    organizationId: row.organizationId ?? null,
    projectId: row.projectId ?? null,
    partnerName: row.partnerName,
    meshRouteId: row.meshRouteId ?? null,
    status: row.status,
    usageUnits: row.usageUnits,
    currency: row.currency,
    amountMicros: row.amountMicros,
    evidenceRef: row.evidenceRef ?? null,
    invoiceNumber: row.invoiceNumber ?? null,
    disputedAt: row.disputedAt ?? null,
    settledAt: row.settledAt ?? null,
    updatedAt: row.updatedAt,
  }))
}

export async function createCommercialSettlement(
  scope: CommercializationScope,
  input: CommercializationSettlementInput,
): Promise<CommercializationMutationResult> {
  const now = Date.now()
  const evidenceRef = input.evidenceRef?.trim() || `commercialization:${scope.organizationId}:${scope.projectId}:settlement:${now}`
  const [settlement] = await db
    .insert(schema.settlementRecords)
    .values({
      id: newId('smt'),
      organizationId: scope.organizationId,
      projectId: scope.projectId,
      meshRouteId: input.meshRouteId ?? null,
      partnerName: input.partnerName.trim(),
      usageWindowStartAt: input.usageWindowStartAt,
      usageWindowEndAt: input.usageWindowEndAt,
      usageUnits: input.usageUnits,
      currency: input.currency?.trim() || 'USD',
      amountMicros: input.amountMicros,
      invoiceNumber: input.invoiceNumber ?? null,
      evidenceRef,
      status: input.status ?? 'draft',
      disputedAt: input.disputedAt ?? null,
      settledAt: input.settledAt ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .returning()

  const auditEvent = await recordAuditEvent({
    projectId: scope.projectId,
    entityType: 'project',
    entityId: scope.projectId,
    action: 'created',
    actorId: scope.role,
    metadata: {
      category: 'commercialization',
      kind: 'settlement',
      organizationId: scope.organizationId,
      projectId: scope.projectId,
      settlementId: settlement.id,
      evidenceRef,
      status: settlement.status,
      amountMicros: settlement.amountMicros,
      currency: settlement.currency,
    },
  })

  return {
    settlement: {
      id: settlement.id,
      organizationId: settlement.organizationId,
      projectId: settlement.projectId,
      partnerName: settlement.partnerName,
      status: settlement.status,
      evidenceRef: settlement.evidenceRef,
    },
    auditEventId: auditEvent.id,
    evidenceRef,
  }
}

export async function patchCommercialSettlement(
  scope: CommercializationScope,
  input: CommercializationSettlementPatchInput,
): Promise<CommercializationMutationResult> {
  const current = await db.query.settlementRecords.findFirst({
    where: eq(schema.settlementRecords.id, input.id),
  })
  if (!current) {
    throw new Error(`Settlement record not found: ${input.id}`)
  }
  if (current.organizationId && current.organizationId !== scope.organizationId) {
    throw new Error(`Settlement record not found in organization: ${input.id}`)
  }
  if (current.projectId && current.projectId !== scope.projectId) {
    throw new Error(`Settlement record not found in project: ${input.id}`)
  }

  const now = Date.now()
  const evidenceRef = input.evidenceRef?.trim() || current.evidenceRef || `commercialization:${scope.organizationId}:${scope.projectId}:settlement:${current.id}`
  const [settlement] = await db
    .update(schema.settlementRecords)
    .set({
      organizationId: scope.organizationId,
      projectId: scope.projectId,
      meshRouteId: input.meshRouteId !== undefined ? input.meshRouteId : current.meshRouteId,
      partnerName: input.partnerName !== undefined ? input.partnerName.trim() : current.partnerName,
      usageWindowStartAt: input.usageWindowStartAt ?? current.usageWindowStartAt,
      usageWindowEndAt: input.usageWindowEndAt ?? current.usageWindowEndAt,
      usageUnits: input.usageUnits ?? current.usageUnits,
      currency: input.currency?.trim() || current.currency,
      amountMicros: input.amountMicros ?? current.amountMicros,
      invoiceNumber: input.invoiceNumber !== undefined ? input.invoiceNumber : current.invoiceNumber,
      evidenceRef,
      status: input.status ?? current.status,
      disputedAt: input.disputedAt !== undefined ? input.disputedAt : current.disputedAt,
      settledAt: input.settledAt !== undefined ? input.settledAt : current.settledAt,
      updatedAt: now,
    })
    .where(eq(schema.settlementRecords.id, input.id))
    .returning()

  const auditEvent = await recordAuditEvent({
    projectId: scope.projectId,
    entityType: 'project',
    entityId: scope.projectId,
    action: 'updated',
    actorId: scope.role,
    metadata: {
      category: 'commercialization',
      kind: 'settlement',
      organizationId: scope.organizationId,
      projectId: scope.projectId,
      settlementId: settlement.id,
      evidenceRef,
      status: settlement.status,
      amountMicros: settlement.amountMicros,
      currency: settlement.currency,
    },
  })

  return {
    settlement: {
      id: settlement.id,
      organizationId: settlement.organizationId,
      projectId: settlement.projectId,
      partnerName: settlement.partnerName,
      status: settlement.status,
      evidenceRef: settlement.evidenceRef,
    },
    auditEventId: auditEvent.id,
    evidenceRef,
  }
}

export async function createCommercialBudget(
  scope: CommercializationScope,
  input: CommercializationBudgetInput,
): Promise<CommercializationMutationResult> {
  const response = await postBillingBudget(
    new Request('http://localhost/api/billing/budgets', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        projectId: scope.projectId,
        name: input.name,
        limitMicros: input.limitMicros,
        period: input.period,
        alertThreshold: input.alertThreshold ?? 80,
        enabled: input.enabled ?? true,
      }),
    }) as BillingRouteRequest,
  )
  const payload = (await response.json()) as { budget?: CommercializationMutationResult['budget']; success?: boolean; error?: string }
  if (!response.ok) {
    throw new Error(payload.error ?? 'Failed to create budget')
  }
  const budget = payload.budget
  if (!budget) {
    throw new Error('Budget was not returned by the budget API')
  }

  const auditEvent = await recordAuditEvent({
    projectId: scope.projectId,
    entityType: 'project',
    entityId: scope.projectId,
    action: 'created',
    actorId: scope.role,
    metadata: {
      category: 'commercialization',
      kind: 'budget',
      organizationId: scope.organizationId,
      projectId: scope.projectId,
      budgetId: budget.id,
      evidenceRef: `commercialization:${scope.organizationId}:${scope.projectId}:budget:${budget.id}`,
      limitDisplay: budget.limitDisplay,
      usagePercent: budget.usagePercent,
    },
  })

  return {
    budget,
    auditEventId: auditEvent.id,
    evidenceRef: `commercialization:${scope.organizationId}:${scope.projectId}:budget:${budget.id}`,
  }
}

export async function patchCommercialBudget(
  scope: CommercializationScope,
  input: CommercializationBudgetPatchInput,
): Promise<CommercializationMutationResult> {
  const response = await patchBillingBudget(
    new Request('http://localhost/api/billing/budgets', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: input.id,
        projectId: scope.projectId,
        name: input.name,
        limitMicros: input.limitMicros,
        period: input.period,
        alertThreshold: input.alertThreshold,
        enabled: input.enabled,
      }),
    }) as BillingRouteRequest,
  )
  const payload = (await response.json()) as { budget?: CommercializationMutationResult['budget']; success?: boolean; error?: string }
  if (!response.ok) {
    throw new Error(payload.error ?? 'Failed to update budget')
  }
  const budget = payload.budget
  if (!budget) {
    throw new Error('Budget was not returned by the budget API')
  }

  const auditEvent = await recordAuditEvent({
    projectId: scope.projectId,
    entityType: 'project',
    entityId: scope.projectId,
    action: 'updated',
    actorId: scope.role,
    metadata: {
      category: 'commercialization',
      kind: 'budget',
      organizationId: scope.organizationId,
      projectId: scope.projectId,
      budgetId: budget.id,
      evidenceRef: `commercialization:${scope.organizationId}:${scope.projectId}:budget:${budget.id}`,
      limitDisplay: budget.limitDisplay,
      usagePercent: budget.usagePercent,
    },
  })

  return {
    budget,
    auditEventId: auditEvent.id,
    evidenceRef: `commercialization:${scope.organizationId}:${scope.projectId}:budget:${budget.id}`,
  }
}

async function fetchCommercialCosts(projectId: string) {
  const response = await getBillingCosts(
    new Request(`http://localhost/api/billing/costs?projectId=${encodeURIComponent(projectId)}`) as BillingRouteRequest,
  )
  return (await response.json()) as CommercializationView['costs']
}

async function fetchCommercialBudgets(projectId: string) {
  const response = await getBillingBudgets(
    new Request(`http://localhost/api/billing/budgets?projectId=${encodeURIComponent(projectId)}`) as BillingRouteRequest,
  )
  return (await response.json()) as CommercializationView['budgets']
}

async function listCommercialAuditEvents(projectId: string) {
  return listAuditEvents({ projectId })
}

function summarizeCommercialization(
  settlements: CommercializationView['settlements'],
  costs: CommercializationView['costs'],
  budgets: CommercializationView['budgets'],
) {
  const totalBudgetLimitMicros = budgets.budgets.reduce((sum, budget) => sum + parseBudgetMicros(budget.limitDisplay), 0)
  const totalBudgetUsedMicros = budgets.budgets.reduce((sum, budget) => sum + parseBudgetMicros(budget.usedDisplay), 0)
  return {
    settlementCount: settlements.length,
    issuedSettlementCount: settlements.filter((settlement) => settlement.status === 'issued').length,
    totalCostMicros: costs.summary.totalCostMicros,
    totalBudgetLimitMicros,
    totalBudgetUsedMicros,
    totalBudgetRemainingMicros: Math.max(0, totalBudgetLimitMicros - totalBudgetUsedMicros),
    totalBudgetUsagePercent: totalBudgetLimitMicros > 0 ? (totalBudgetUsedMicros / totalBudgetLimitMicros) * 100 : 0,
  }
}

function buildCommercializationLineage(
  settlements: CommercializationView['settlements'],
  auditEvents: Array<{ id: string; action: string; entityType: string; entityId: string; createdAt: number; metadata?: string | null }>,
) {
  const settlementEntries = settlements.map((settlement) => ({
    id: settlement.id,
    kind: 'settlement' as const,
    label: settlement.partnerName,
    detail: settlement.evidenceRef ?? `Settlement ${settlement.id}`,
    createdAt: settlement.updatedAt,
  }))

  const auditEntries = auditEvents.map((event) => ({
    id: event.id,
    kind: 'audit' as const,
    label: `${event.action} ${event.entityType}`,
    detail: event.metadata ? event.metadata.slice(0, 160) : `${event.entityType}:${event.entityId}`,
    createdAt: event.createdAt,
  }))

  return [...settlementEntries, ...auditEntries].sort((a, b) => b.createdAt - a.createdAt)
}

function parseBudgetMicros(value: string): number {
  const numeric = Number.parseFloat(value.replace(/[^0-9.-]/g, ''))
  return Number.isFinite(numeric) ? Math.round(numeric * 1_000_000) : 0
}
