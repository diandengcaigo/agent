import { NextRequest, NextResponse } from 'next/server'
import { desc } from 'drizzle-orm'
import { z } from 'zod'

import { db, schema } from '@/db/client'
import { ReviewServiceError, createReviewCycle } from '@/server/review-service'

/** GET /api/review-cycles — List all review cycles, newest first */
export async function GET() {
  try {
    const cycles = await db.query.reviewCycles.findMany({
      orderBy: [desc(schema.reviewCycles.createdAt)],
    })
    return NextResponse.json({ cycles })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[review-cycles] GET error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

const CreateBody = z.object({
  revieweeAgentId: z.string().min(1),
  conversationId: z.string().min(1),
  trigger: z.enum(['auto', 'manual']).default('manual'),
  reviewPrompt: z.string().optional(),
})

/** POST /api/review-cycles — Create a new review cycle */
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
    const cycle = await createReviewCycle({
      revieweeAgentId: parsed.data.revieweeAgentId,
      conversationId: parsed.data.conversationId,
      trigger: parsed.data.trigger,
      reviewPrompt: parsed.data.reviewPrompt,
    })
    return NextResponse.json({ cycle }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[review-cycles] POST error:', message)
    if (err instanceof ReviewServiceError) {
      if (err.code === 'REVIEW_CONVERSATION_NOT_FOUND' || err.code === 'REVIEW_AGENT_NOT_FOUND') {
        return NextResponse.json({ error: message }, { status: 404 })
      }
    }
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
