import { NextRequest, NextResponse } from 'next/server'

import { AppError } from '@/server/app-error'
import {
  getProjectSideEffectLedgerSummary,
  recoverProjectSideEffect,
} from '@/server/project-side-effect-ledger'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: NextRequest, ctx: RouteContext): Promise<Response> {
  const { id } = await ctx.params
  try {
    return NextResponse.json(await getProjectSideEffectLedgerSummary(id))
  } catch (error) {
    return projectSideEffectErrorResponse(error, 'Failed to load project side-effect ledger')
  }
}

export async function POST(req: NextRequest, ctx: RouteContext): Promise<Response> {
  const { id } = await ctx.params
  const body = (await req.json().catch(() => null)) as null | { effectId?: string; reason?: string }
  const effectId = body?.effectId?.trim()
  if (!effectId) {
    return NextResponse.json({ error: 'effectId is required' }, { status: 400 })
  }

  try {
    const result = await recoverProjectSideEffect(id, effectId, body?.reason?.trim() || 'manual recovery')
    return NextResponse.json(result)
  } catch (error) {
    return projectSideEffectErrorResponse(error, 'Failed to recover project side effect')
  }
}

function projectSideEffectErrorResponse(error: unknown, fallback: string): Response {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
