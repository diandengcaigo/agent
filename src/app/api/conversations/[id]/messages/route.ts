import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  ConversationServiceError,
  clearConversationHistory,
  getConversationById,
  listMessages,
  sendMessage,
} from '@/server/conversation-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

const SendBody = z
  .object({
    content: z.string().default(''),
    mentionedAgentIds: z.array(z.string()).optional(),
    parentMessageId: z.string().optional(),
    attachmentIds: z.array(z.string()).optional(),
  })
  .refine(
    (d) => d.content.trim().length > 0 || (d.attachmentIds && d.attachmentIds.length > 0),
    { message: '必须提供 content 或 attachmentIds 之一' },
  )

export async function GET(_req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const conversation = await getConversationById(id)
  if (!conversation) {
    return NextResponse.json({ error: `Conversation not found: ${id}` }, { status: 404 })
  }
  const messages = await listMessages(id)
  return NextResponse.json({ messages })
}

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = SendBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const result = await sendMessage({
      conversationId: id,
      content: parsed.data.content,
      mentionedAgentIds: parsed.data.mentionedAgentIds,
      parentMessageId: parsed.data.parentMessageId,
      attachmentIds: parsed.data.attachmentIds,
    })
    return NextResponse.json(result, { status: 202 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (err instanceof ConversationServiceError) {
      if (err.code === 'CONVERSATION_NOT_FOUND') {
        return NextResponse.json({ error: message }, { status: 404 })
      }
      if (err.code === 'ACTIVE_AGENT_RUNS') {
        return NextResponse.json({ error: message }, { status: 409 })
      }
    }
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(_req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  try {
    const result = await clearConversationHistory(id)
    return NextResponse.json(result)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof ConversationServiceError && err.code === 'CONVERSATION_NOT_FOUND'
        ? 404
        : err instanceof ConversationServiceError && err.code === 'ACTIVE_AGENT_RUNS'
          ? 409
          : 500
    return NextResponse.json({ error: message }, { status })
  }
}
