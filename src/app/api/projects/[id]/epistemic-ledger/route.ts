import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  calibrateEpistemicEntry,
  getEpistemicLedger,
  recordEpistemicEntry,
  EpistemicLedgerServiceError,
} from '@/server/epistemic-ledger-service'

const EntryBody = z.object({
  subjectType: z.string().min(1),
  subjectKey: z.string().min(1),
  statement: z.string().min(1),
  kind: z.enum(['fact', 'assumption', 'unknown', 'hypothesis']).optional(),
  confidence: z.number().int().min(0).max(100).optional(),
  evidence: z.array(z.string().min(1)).optional(),
  rationale: z.string().nullable().optional(),
  unknownReason: z.string().nullable().optional(),
  status: z.enum(['open', 'resolved', 'rejected']).optional(),
  expectedVersion: z.number().int().positive().optional(),
})

const CalibrationBody = z.object({
  entryId: z.string().min(1),
  outcome: z.enum(['confirmed', 'disconfirmed', 'mixed']),
  observedConfidence: z.number().int().min(0).max(100).optional(),
  evidence: z.array(z.string().min(1)).optional(),
  notes: z.string().nullable().optional(),
  expectedVersion: z.number().int().positive().optional(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const snapshot = await getEpistemicLedger(id)
  return NextResponse.json({ ...snapshot, snapshot })
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = EntryBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid epistemic ledger body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const entry = await recordEpistemicEntry(id, parsed.data)
    const ledger = await getEpistemicLedger(id)
    return NextResponse.json({ entry, ledger, snapshot: ledger }, { status: 201 })
  } catch (err) {
    return epistemicLedgerErrorResponse(err, 'Failed to record epistemic entry')
  }
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = CalibrationBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid epistemic calibration body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const calibration = await calibrateEpistemicEntry(parsed.data.entryId, parsed.data, id)
    const ledger = await getEpistemicLedger(id)
    return NextResponse.json({ calibration, ledger, snapshot: ledger })
  } catch (err) {
    return epistemicLedgerErrorResponse(err, 'Failed to calibrate epistemic entry')
  }
}

function epistemicLedgerErrorResponse(err: unknown, fallback: string) {
  if (err instanceof EpistemicLedgerServiceError) {
    const status =
      err.code === 'EPISTEMIC_LEDGER_PROJECT_NOT_FOUND' || err.code === 'EPISTEMIC_LEDGER_NOT_FOUND'
        ? 404
        : err.code === 'EPISTEMIC_LEDGER_CONFLICT'
          ? 409
          : 400
    return NextResponse.json({ error: err.message, code: err.code }, { status })
  }
  console.error('[projects/epistemic-ledger] request failed', err)
  return NextResponse.json({ error: fallback }, { status: 500 })
}
