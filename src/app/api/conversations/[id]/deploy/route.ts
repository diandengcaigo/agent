import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { getConversationById } from '@/server/conversation-service'
import {
  deploySelectedArtifact,
  handleDeployCommand,
  listDeployCandidates,
} from '@/server/deploy-command-service'
import { getConversationById } from '@/server/conversation-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

const DeployBody = z.object({
  artifactId: z.string().min(1).optional(),
})

export async function GET(_req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const conversation = await getConversationById(id)
  if (!conversation) {
    return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
  }
  try {
    const candidates = await listDeployCandidates(id)
    return NextResponse.json({ candidates })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const conversation = await getConversationById(id)
  if (!conversation) {
    return NextResponse.json({ error: `Conversation not found: ${id}` }, { status: 404 })
  }
  const raw = await req.json().catch(() => ({}))
  const parsed = DeployBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const result = parsed.data.artifactId
      ? await deploySelectedArtifact({
          conversationId: id,
          artifactId: parsed.data.artifactId,
        })
      : await handleDeployCommand({ conversationId: id })
    return NextResponse.json(result)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status = /Conversation not found/i.test(message) || /Artifact not found/i.test(message) ? 404 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
