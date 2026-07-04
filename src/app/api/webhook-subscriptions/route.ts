import { desc } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { db, schema } from '@/db/client'
import { statusForErrorMessage } from '@/server/api-error'
import { createSubscription } from '@/server/webhook-service'

export async function GET() {
  try {
    const subscriptions = await db.query.webhookSubscriptions.findMany({
      orderBy: [desc(schema.webhookSubscriptions.createdAt)],
    })
    return NextResponse.json({ subscriptions })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[webhook-subscriptions] GET error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

const CreateBody = z.object({
  name: z.string().min(1).max(128),
  path: z.string().min(1).max(128),
  secret: z.string().min(8).max(256),
  prompt: z.string().min(1),
  skillIds: z.array(z.string()).default([]),
  agentId: z.string().min(1),
  conversationId: z.string().min(1),
  enabled: z.boolean().optional(),
})

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = CreateBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const subscription = await createSubscription(parsed.data)
    return NextResponse.json({ subscription }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[webhook-subscriptions] POST error:', message)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}
