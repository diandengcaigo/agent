import type { NextRequest } from 'next/server'

import { RegenerateConversationError } from '@/server/conversation-service'
import { mobileJson, mobileOptions } from '@/server/mobile-cors'
import { requireMobileAuth } from '@/server/mobile-auth'
import { regenerateMobileResponse } from '@/server/mobile-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export const OPTIONS = mobileOptions

export async function POST(req: NextRequest, ctx: RouteContext) {
  const authError = requireMobileAuth(req)
  if (authError) return authError

  const { id } = await ctx.params
  try {
    const result = await regenerateMobileResponse({ conversationId: id })
    return mobileJson(req, result, { status: 202 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof RegenerateConversationError && err.code === 'CONVERSATION_NOT_FOUND'
        ? 404
        : err instanceof RegenerateConversationError && err.code === 'NO_USER_MESSAGE_TO_REGENERATE'
          ? 409
          : 500
    return mobileJson(req, { error: message }, { status })
  }
}
