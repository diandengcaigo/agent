/**
 * Billing Budgets API — V4 Beta.2
 *
 * REST endpoints for persistent budget management:
 * - GET  /api/billing/budgets  — List budgets
 * - POST /api/billing/budgets  — Create a new budget
 * - PATCH /api/billing/budgets — Update an existing budget
 */

import { NextRequest, NextResponse } from 'next/server'

import {
  BillingLedgerError,
  createBillingBudget,
  listBillingBudgets,
  patchBillingBudget,
} from '@/server/billing/billing-ledger-service'

function validateCreateInput(input: unknown) {
  const obj = input as Record<string, unknown>
  if (!obj || typeof obj !== 'object') {
    throw new Error('Request body is required')
  }
  if (!obj.projectId || typeof obj.projectId !== 'string' || !obj.projectId.trim()) {
    throw new Error('Field "projectId" is required and must be a non-empty string')
  }
  if (!obj.name || typeof obj.name !== 'string' || !obj.name.trim()) {
    throw new Error('Field "name" is required and must be a non-empty string')
  }
  if (typeof obj.limitMicros !== 'number' || obj.limitMicros <= 0) {
    throw new Error('Field "limitMicros" is required and must be a positive number')
  }
  const period = obj.period as string
  if (!period || !['daily', 'weekly', 'monthly', 'quarterly'].includes(period)) {
    throw new Error('Field "period" must be one of: daily, weekly, monthly, quarterly')
  }

  return {
    projectId: obj.projectId.trim(),
    name: obj.name.trim(),
    limitMicros: obj.limitMicros,
    period: period as 'daily' | 'weekly' | 'monthly' | 'quarterly',
    alertThreshold: typeof obj.alertThreshold === 'number' ? obj.alertThreshold : 80,
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : true,
  }
}

function validatePatchInput(input: unknown) {
  const obj = input as Record<string, unknown>
  if (!obj || typeof obj !== 'object' || typeof obj.id !== 'string' || !obj.id.trim()) {
    throw new Error('Field "id" is required and must be a non-empty string')
  }

  return {
    id: obj.id.trim(),
    projectId: typeof obj.projectId === 'string' ? obj.projectId.trim() : undefined,
    name: typeof obj.name === 'string' ? obj.name.trim() : undefined,
    limitMicros: typeof obj.limitMicros === 'number' ? obj.limitMicros : undefined,
    period:
      typeof obj.period === 'string' && ['daily', 'weekly', 'monthly', 'quarterly'].includes(obj.period)
        ? (obj.period as 'daily' | 'weekly' | 'monthly' | 'quarterly')
        : undefined,
    alertThreshold: typeof obj.alertThreshold === 'number' ? obj.alertThreshold : undefined,
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : undefined,
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url)
  const result = await listBillingBudgets(searchParams.get('projectId') ?? undefined)
  return NextResponse.json(result)
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json()
    const input = validateCreateInput(body)
    const budget = await createBillingBudget(input)
    return NextResponse.json({ success: true, budget }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    const status = err instanceof BillingLedgerError && err.code === 'BILLING_INVALID_INPUT' ? 400 : 400
    return NextResponse.json({ success: false, error: message }, { status })
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json()
    const input = validatePatchInput(body)
    const budget = await patchBillingBudget(input)
    return NextResponse.json({ success: true, budget })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    if (err instanceof BillingLedgerError && err.code === 'BILLING_BUDGET_NOT_FOUND') {
      return NextResponse.json({ success: false, error: message }, { status: 404 })
    }
    return NextResponse.json({ success: false, error: message }, { status: 400 })
  }
}
