import { NextResponse } from 'next/server'

import { AppError } from '@/server/app-error'
import { getLatestProjectPaacRunReviewSummary } from '@/server/paac-run-review'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, ctx: RouteContext): Promise<Response> {
  const { id } = await ctx.params
  try {
    return NextResponse.json(await getLatestProjectPaacRunReviewSummary(id))
  } catch (error) {
    return projectRunReviewErrorResponse(error, 'Failed to load project run review summary')
  }
}

function projectRunReviewErrorResponse(error: unknown, fallback: string): Response {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
