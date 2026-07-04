import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  CreateConversationError,
  createConversation,
  listConversations,
} from '@/server/conversation-service'

const CreateBody = z.object({
  title: z.string().optional(),
  mode: z.enum(['single', 'group']),
  agentIds: z.array(z.string()).min(1),
  boundPath: z.string().optional(),
})

export async function GET() {
  const conversations = await listConversations()
  return NextResponse.json({ conversations })
}

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = CreateBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const conversation = await createConversation(parsed.data)
    return NextResponse.json({ conversation }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof CreateConversationError ? getCreateConversationStatus(err.code) : 500
    return NextResponse.json({ error: message }, { status })
  }
}

function getCreateConversationStatus(
  code: CreateConversationError['code'],
): 400 | 403 | 404 {
  switch (code) {
    case 'AGENTS_NOT_FOUND':
    case 'BOUND_PATH_NOT_FOUND':
      return 404
    case 'BOUND_PATH_NOT_ALLOWED':
    case 'BOUND_PATH_NOT_READABLE_WRITABLE':
      return 403
    default:
      return 400
  }
}
