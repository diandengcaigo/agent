import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createDecisionLedgerEntry,
  DecisionLedgerServiceError,
  getDecisionLedgerReadiness,
  listDecisionLedgerEntries,
  updateDecisionLedgerEntry,
} from '@/server/decision-ledger-service'

const CreateDecisionLedgerBody = z.object({
  title: z.string().min(1),
  category: z.enum(['scope', 'release', 'staffing', 'risk', 'escalation', 'architecture', 'ops']),
  authorityBoundary: z.string().min(1),
  ownerId: z.string().min(1),
  riskLevel: z.enum(['low', 'medium', 'high']),
  evidence: z.array(z.string().min(1)).optional(),
  rollbackPlan: z.string().min(1),
  escalationTier: z.number().int().positive().optional(),
  decisionStatus: z.enum(['PROPOSED', 'APPROVED', 'DELEGATED', 'ESCALATED']).optional(),
  decisionReason: z.string().nullable().optional(),
})

const UpdateDecisionLedgerBody = z.object({
  id: z.string().min(1),
  expectedVersion: z.number().int().positive(),
  decisionStatus: z.enum(['APPROVED', 'DELEGATED', 'ESCALATED']),
  decisionReason: z.string().nullable().optional(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const [entries, readiness] = await Promise.all([listDecisionLedgerEntries(id), getDecisionLedgerReadiness(id)])
  const snapshot = { entries, readiness }
  return NextResponse.json({ entries, readiness, snapshot })
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = CreateDecisionLedgerBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid decision ledger body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const entry = await createDecisionLedgerEntry(id, parsed.data)
    return NextResponse.json({ entry }, { status: 201 })
  } catch (err) {
    if (err instanceof DecisionLedgerServiceError) {
      const status = err.code === 'DECISION_LEDGER_PROJECT_NOT_FOUND' ? 404 : 400
      return NextResponse.json({ error: err.message, code: err.code }, { status })
    }
    return NextResponse.json({ error: 'Failed to create decision ledger entry' }, { status: 500 })
  }
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = UpdateDecisionLedgerBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid decision ledger update body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const entry = await updateDecisionLedgerEntry(parsed.data.id, parsed.data, id)
    return NextResponse.json({ entry })
  } catch (err) {
    if (err instanceof DecisionLedgerServiceError) {
      const status = err.code === 'DECISION_LEDGER_NOT_FOUND' ? 404 : 400
      return NextResponse.json({ error: err.message, code: err.code }, { status })
    }
    return NextResponse.json({ error: 'Failed to update decision ledger entry' }, { status: 500 })
  }
}
