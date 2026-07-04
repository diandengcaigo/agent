import { NextRequest, NextResponse } from 'next/server'

import { ContextCompactionError, compactConversation } from '@/server/context-compaction-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  try {
    const result = await compactConversation(id, req.signal)
    return NextResponse.json(result)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof ContextCompactionError && err.code === 'CONVERSATION_NOT_FOUND'
        ? 404
        : err instanceof ContextCompactionError &&
            (err.code === 'NO_COMPACTABLE_HISTORY' || err.code === 'NO_COMPACTABLE_TEXT')
          ? 409
          : err instanceof ContextCompactionError
            ? 500
            : 500
    return NextResponse.json({ error: message }, { status })
  }
}
