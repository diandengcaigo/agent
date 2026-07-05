import { NextResponse } from 'next/server'

import { AppError } from '@/server/app-error'
import { getLatestPaacRunReviewSummary } from '@/server/paac-run-review'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getLatestPaacRunReviewSummary())
  } catch (error) {
    return latestRunReviewErrorResponse(error, 'Failed to load latest run review summary')
  }
}

function latestRunReviewErrorResponse(error: unknown, fallback: string): Response {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
