/**
 * Billing Budgets API — V4 Beta.2
 *
 * Exposes REST endpoints for budget management:
 * - GET  /api/billing/budgets  — List all budgets
 * - POST /api/billing/budgets  — Create a new budget
 *
 * Uses in-memory storage for MVP; production would use a database.
 */

import { NextRequest, NextResponse } from 'next/server'

// ─── Types ──────────────────────────────────────────────────────────────────

interface Budget {
  id: string
  projectId: string
  name: string
  limitMicros: number
  limitDisplay: string
  usedMicros: number
  usedDisplay: string
  usagePercent: number
  period: 'daily' | 'weekly' | 'monthly' | 'quarterly'
  alertThreshold: number
  enabled: boolean
  createdAt: number
  updatedAt: number
}

interface CreateBudgetInput {
  projectId: string
  name: string
  limitMicros: number
  period: 'daily' | 'weekly' | 'monthly' | 'quarterly'
  alertThreshold: number
  enabled: boolean
}

interface PatchBudgetInput {
  id: string
  projectId?: string
  name?: string
  limitMicros?: number
  period?: 'daily' | 'weekly' | 'monthly' | 'quarterly'
  alertThreshold?: number
  enabled?: boolean
}

// ─── In-memory store ────────────────────────────────────────────────────────

const budgets: Map<string, Budget> = new Map()

// Seed a default budget
budgets.set('bud_default', {
  id: 'bud_default',
  projectId: 'proj_default',
  name: 'Default Monthly Budget',
  limitMicros: 10_000_000,
  limitDisplay: '$10.00',
  usedMicros: 344_800,
  usedDisplay: '$0.34',
  usagePercent: 3.45,
  period: 'monthly',
  alertThreshold: 80,
  enabled: true,
  createdAt: Date.now() - 7 * 86_400_000,
  updatedAt: Date.now(),
})

// ─── Helpers ────────────────────────────────────────────────────────────────

function generateId(): string {
  return `bud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

function microsToDisplay(micros: number): string {
  return `$${(micros / 1_000_000).toFixed(6)}`
}

function validateCreateInput(input: unknown): CreateBudgetInput {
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

// ─── GET /api/billing/budgets ───────────────────────────────────────────────

/**
 * List all budgets, optionally filtered by project.
 *
 * Query parameters:
 * - projectId (optional): Filter by project ID
 *
 * Responses:
 * - 200: Array of budgets
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url)
  const projectId = searchParams.get('projectId')

  const all = Array.from(budgets.values())
  const result = projectId ? all.filter((b) => b.projectId === projectId) : all

  return NextResponse.json({
    success: true,
    budgets: result,
    total: result.length,
  })
}

// ─── POST /api/billing/budgets ──────────────────────────────────────────────

/**
 * Create a new budget.
 *
 * Request body (JSON):
 * ```json
 * {
 *   "projectId": "string (required)",
 *   "name": "string (required)",
 *   "limitMicros": "number (required, positive)",
 *   "period": "daily | weekly | monthly | quarterly (required)",
 *   "alertThreshold": "number (optional, 0-100, default: 80)",
 *   "enabled": "boolean (optional, default: true)"
 * }
 * ```
 *
 * Responses:
 * - 201: Budget created
 * - 400: Invalid input
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json()
    const input = validateCreateInput(body)

    if ((input.alertThreshold ?? 80) < 0 || (input.alertThreshold ?? 80) > 100) {
      return NextResponse.json(
        { success: false, error: 'Field "alertThreshold" must be between 0 and 100' },
        { status: 400 },
      )
    }

    const now = Date.now()
    const budget: Budget = {
      id: generateId(),
      projectId: input.projectId,
      name: input.name,
      limitMicros: input.limitMicros,
      limitDisplay: microsToDisplay(input.limitMicros),
      usedMicros: 0,
      usedDisplay: '$0.00',
      usagePercent: 0,
      period: input.period,
      alertThreshold: input.alertThreshold,
      enabled: input.enabled,
      createdAt: now,
      updatedAt: now,
    }

    budgets.set(budget.id, budget)

    return NextResponse.json(
      { success: true, budget },
      { status: 201 },
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 },
    )
  }
}

// ─── PATCH /api/billing/budgets ─────────────────────────────────────────────

/**
 * Update an existing budget.
 */
export async function PATCH(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json()
    const obj = body as Record<string, unknown>
    if (!obj || typeof obj !== 'object' || typeof obj.id !== 'string' || !obj.id.trim()) {
      return NextResponse.json({ success: false, error: 'Field "id" is required and must be a non-empty string' }, { status: 400 })
    }

    const input: PatchBudgetInput = {
      id: obj.id.trim(),
      projectId: typeof obj.projectId === 'string' ? obj.projectId.trim() : undefined,
      name: typeof obj.name === 'string' ? obj.name.trim() : undefined,
      limitMicros: typeof obj.limitMicros === 'number' ? obj.limitMicros : undefined,
      period: typeof obj.period === 'string' && ['daily', 'weekly', 'monthly', 'quarterly'].includes(obj.period)
        ? (obj.period as PatchBudgetInput['period'])
        : undefined,
      alertThreshold: typeof obj.alertThreshold === 'number' ? obj.alertThreshold : undefined,
      enabled: typeof obj.enabled === 'boolean' ? obj.enabled : undefined,
    }

    const current = budgets.get(input.id)
    if (!current) {
      return NextResponse.json({ success: false, error: `Budget not found: ${input.id}` }, { status: 404 })
    }

    const limitMicros = input.limitMicros ?? current.limitMicros
    const usedMicros = current.usedMicros
    const updated: Budget = {
      ...current,
      projectId: input.projectId ?? current.projectId,
      name: input.name ?? current.name,
      limitMicros,
      limitDisplay: microsToDisplay(limitMicros),
      usagePercent: limitMicros > 0 ? Math.min(100, (usedMicros / limitMicros) * 100) : 0,
      period: input.period ?? current.period,
      alertThreshold: input.alertThreshold ?? current.alertThreshold,
      enabled: input.enabled ?? current.enabled,
      updatedAt: Date.now(),
    }

    budgets.set(updated.id, updated)

    return NextResponse.json({ success: true, budget: updated })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ success: false, error: message }, { status: 400 })
  }
}
