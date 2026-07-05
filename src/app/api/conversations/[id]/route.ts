import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  addAgentsToConversation,
  ConversationServiceError,
  deleteConversation,
  renameConversation,
  setConversationApprovalMode,
  toggleArchiveConversation,
  togglePinConversation,
} from '@/server/conversation-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function DELETE(_req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  try {
    await deleteConversation(id)
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status = /Conversation not found/i.test(message) ? 404 : 500
    return NextResponse.json({ error: message }, { status })
  }
}

const PatchBody = z
  .object({
    addAgentIds: z.array(z.string()).min(1).optional(),
    title: z.string().min(1).max(100).optional(),
    fsWriteApprovalMode: z.enum(['auto', 'review']).optional(),
    togglePin: z.literal(true).optional(),
    toggleArchive: z.literal(true).optional(),
  })
  .refine(
    (d) =>
      d.addAgentIds !== undefined ||
      d.title !== undefined ||
      d.fsWriteApprovalMode !== undefined ||
      d.togglePin !== undefined ||
      d.toggleArchive !== undefined,
    {
      message:
        'At least one of addAgentIds / title / fsWriteApprovalMode / togglePin / toggleArchive is required',
    },
  )

export async function PATCH(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = PatchBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    let conversation
    if (parsed.data.title !== undefined) {
      conversation = await renameConversation(id, parsed.data.title)
    }
    if (parsed.data.addAgentIds !== undefined) {
      conversation = await addAgentsToConversation({
        conversationId: id,
        agentIds: parsed.data.addAgentIds,
      })
    }
    if (parsed.data.fsWriteApprovalMode !== undefined) {
      conversation = await setConversationApprovalMode(id, parsed.data.fsWriteApprovalMode)
    }
    if (parsed.data.togglePin) {
      conversation = await togglePinConversation(id)
    }
    if (parsed.data.toggleArchive) {
      conversation = await toggleArchiveConversation(id)
    }
    return NextResponse.json({ conversation })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      /not found/i.test(message) ||
      /title cannot be empty/i.test(message) ||
      /title too long/i.test(message) ||
      /at least one agent is required/i.test(message) ||
      /single conversation requires exactly one agent/i.test(message) ||
      /group conversation requires at least two agents/i.test(message) ||
      /agents not found/i.test(message) ||
      /path does not exist/i.test(message) ||
      /not a directory/i.test(message) ||
      /not readable\/writable/i.test(message) ||
      /path is not allowed/i.test(message) ||
      /only user messages can be withdrawn/i.test(message) ||
      /pin_limit_exceeded/i.test(message)
        ? 400
        : 500
    return NextResponse.json({ error: message }, { status })
  }
}
