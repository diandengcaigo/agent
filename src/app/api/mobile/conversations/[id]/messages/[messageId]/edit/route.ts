import type { NextRequest } from 'next/server'
import { z } from 'zod'

import { ConversationServiceError } from '@/server/conversation-service'
import { mobileJson, mobileOptions } from '@/server/mobile-cors'
import { requireMobileAuth } from '@/server/mobile-auth'
import { editMobileMessage } from '@/server/mobile-service'

interface RouteContext {
  params: Promise<{ id: string; messageId: string }>
}

const Body = z.object({
  content: z.string().min(1).max(12000),
})

export const OPTIONS = mobileOptions

export async function POST(req: NextRequest, ctx: RouteContext) {
  const authError = requireMobileAuth(req)
  if (authError) return authError

  const raw = await req.json().catch(() => null)
  const parsed = Body.safeParse(raw)
  if (!parsed.success) {
    return mobileJson(req, { error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const { id, messageId } = await ctx.params
  try {
    const result = await editMobileMessage({
      conversationId: id,
      messageId,
      content: parsed.data.content,
    })
    return mobileJson(req, result, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof ConversationServiceError && err.code === 'CONVERSATION_NOT_FOUND'
        ? 404
        : err instanceof ConversationServiceError && err.code === 'MESSAGE_NOT_FOUND'
          ? 404
        : err instanceof ConversationServiceError && err.code === 'MESSAGE_NOT_LATEST'
          ? 409
        : err instanceof ConversationServiceError && err.code === 'ACTIVE_AGENT_RUNS'
          ? 409
          : err instanceof ConversationServiceError && err.code === 'MESSAGE_NOT_EDITABLE'
            ? 409
            : 500
    return mobileJson(req, { error: message }, { status })
  }
}
