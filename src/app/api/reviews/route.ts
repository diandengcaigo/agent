import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createReview,
  listReviews,
  ReviewResultServiceError,
} from '@/server/review-result-service'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const projectId = searchParams.get('projectId') ?? undefined
    const reviews = await listReviews(projectId)
    return NextResponse.json({ reviews })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

const CreateBody = z.object({
  projectId: z.string().min(1),
  taskId: z.string().min(1),
  runId: z.string().optional(),
  workspaceId: z.string().optional(),
  branchName: z.string().optional(),
  commitSha: z.string().optional(),
  changedFiles: z.array(z.string()).optional(),
  diffSummary: z.string().optional(),
  testResultArtifactId: z.string().optional(),
  riskNotes: z.string().optional(),
})

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = CreateBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const review = await createReview(parsed.data)
    return NextResponse.json({ review }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
