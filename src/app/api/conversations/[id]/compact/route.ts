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
    const status = /Conversation not found/i.test(message)
      ? 404
      : /No compactable history yet|No compactable text in selected history/i.test(message)
        ? 400
        : 500
    return NextResponse.json({ error: message }, { status })
  }
}
