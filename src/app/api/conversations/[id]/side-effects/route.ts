import { NextRequest, NextResponse } from 'next/server'

import {
  compensateSideEffect,
  getSideEffectEntry,
  listRecoverableSideEffects,
  listSideEffects,
  summarizeSideEffects,
} from '@/server/side-effect-ledger-service'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: conversationId } = await params
  const sideEffects = await listSideEffects(conversationId)
  const snapshot = {
    conversationId,
    summary: summarizeSideEffects(sideEffects),
    sideEffects,
    recoverable: await listRecoverableSideEffects(conversationId),
  }
  return NextResponse.json({
    ...snapshot,
    snapshot,
  })
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: conversationId } = await params
  const body = (await req.json().catch(() => null)) as null | {
    effectId?: string
    reason?: string
  }
  const effectId = body?.effectId?.trim()
  if (!effectId) {
    return NextResponse.json({ error: 'effectId is required' }, { status: 400 })
  }

  const current = await getSideEffectEntry(effectId)
  if (current.conversationId !== conversationId) {
    return NextResponse.json({ error: 'Side effect not found' }, { status: 404 })
  }

  const updated = await compensateSideEffect(effectId, body?.reason?.trim() || 'manual recovery')
  return NextResponse.json({
    conversationId,
    sideEffect: updated,
  })
}
