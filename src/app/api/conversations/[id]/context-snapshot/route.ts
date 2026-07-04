import { NextResponse } from 'next/server'

import {
  buildConversationContextCompactionPlan,
  getConversationContextSnapshot,
  previewConversationContextMerge,
} from '@/server/context-broker-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const [snapshot, mergePreview] = await Promise.all([
    getConversationContextSnapshot(id),
    previewConversationContextMerge(id),
  ])
  const compactionPlan = await buildConversationContextCompactionPlan(id)
  return NextResponse.json({ snapshot, mergePreview, compactionPlan })
}
