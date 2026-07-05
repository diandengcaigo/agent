import { NextResponse } from 'next/server'
import { z } from 'zod'

import { AppError } from '@/server/app-error'
import { createPaacWorktree, getPaacWorktreeLifecycleSummary, removePaacWorktree } from '@/server/paac-worktree-lifecycle'

const QuerySchema = z.object({
  projectId: z.string().min(1),
})

const CreateBodySchema = z.object({
  projectId: z.string().min(1),
  branchName: z.string().min(1),
  startPoint: z.string().min(1).optional(),
  worktreePath: z.string().min(1).optional(),
})

const DeleteBodySchema = z.object({
  projectId: z.string().min(1),
  worktreePath: z.string().min(1),
  force: z.boolean().optional(),
})

export async function GET(request: Request): Promise<Response> {
  const parsed = QuerySchema.safeParse({
    projectId: new URL(request.url).searchParams.get('projectId') ?? undefined,
  })
  if (!parsed.success) {
    return NextResponse.json({ error: 'Missing projectId' }, { status: 400 })
  }

  try {
    return NextResponse.json(await getPaacWorktreeLifecycleSummary(parsed.data.projectId))
  } catch (error) {
    return worktreeErrorResponse(error, 'Failed to load worktree lifecycle summary')
  }
}

export async function POST(request: Request): Promise<Response> {
  const parsed = CreateBodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid worktree create body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    return NextResponse.json(await createPaacWorktree(parsed.data), { status: 201 })
  } catch (error) {
    return worktreeErrorResponse(error, 'Failed to create worktree')
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const parsed = DeleteBodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid worktree delete body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    return NextResponse.json(await removePaacWorktree(parsed.data))
  } catch (error) {
    return worktreeErrorResponse(error, 'Failed to remove worktree')
  }
}

function worktreeErrorResponse(error: unknown, fallback: string): Response {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
