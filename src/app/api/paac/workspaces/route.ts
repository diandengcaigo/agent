import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { AppError } from '@/server/app-error'
import { bindPaacWorkspaceToProject, getPaacWorkspaceManagerSummary } from '@/server/paac-workspace-manager'

const QuerySchema = z.object({
  projectId: z.string().min(1),
  conversationId: z.string().min(1).optional(),
})

const BodySchema = z.object({
  projectId: z.string().min(1),
  conversationId: z.string().min(1).optional(),
})

export async function GET(request: NextRequest): Promise<Response> {
  const parsed = QuerySchema.safeParse({
    projectId: request.nextUrl.searchParams.get('projectId') ?? undefined,
    conversationId: request.nextUrl.searchParams.get('conversationId') ?? undefined,
  })
  if (!parsed.success) {
    return NextResponse.json({ error: 'Missing projectId' }, { status: 400 })
  }

  try {
    return NextResponse.json(
      await getPaacWorkspaceManagerSummary(parsed.data.projectId, parsed.data.conversationId),
    )
  } catch (error) {
    return workspaceManagerErrorResponse(error, 'Failed to load workspace manager summary')
  }
}

export async function POST(request: NextRequest): Promise<Response> {
  const parsed = BodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid workspace manager body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    return NextResponse.json(
      await bindPaacWorkspaceToProject(parsed.data.projectId, parsed.data.conversationId),
    )
  } catch (error) {
    return workspaceManagerErrorResponse(error, 'Failed to bind workspace to project')
  }
}

function workspaceManagerErrorResponse(error: unknown, fallback: string): Response {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
