import { NextResponse } from 'next/server'
import { z } from 'zod'

import { AppError } from '@/server/app-error'
import { createPaacReviewCycle, getPaacReviewConsoleSummary } from '@/server/paac-review-console'

const CreateBodySchema = z.object({
  revieweeAgentId: z.string().min(1),
  conversationId: z.string().min(1),
  trigger: z.enum(['auto', 'manual']).optional(),
  reviewPrompt: z.string().optional(),
})

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getPaacReviewConsoleSummary())
  } catch (error) {
    return reviewConsoleErrorResponse(error, 'Failed to load PAAC review console summary')
  }
}

export async function POST(request: Request): Promise<Response> {
  const parsed = CreateBodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid review console body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    return NextResponse.json(
      { cycle: await createPaacReviewCycle(parsed.data) },
      { status: 201 },
    )
  } catch (error) {
    return reviewConsoleErrorResponse(error, 'Failed to create PAAC review cycle')
  }
}

function reviewConsoleErrorResponse(error: unknown, fallback: string): Response {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
