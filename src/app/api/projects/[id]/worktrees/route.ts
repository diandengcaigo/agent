import { NextResponse } from 'next/server'

import { AppError } from '@/server/app-error'
import { getPaacWorktreeLifecycleSummary } from '@/server/paac-worktree-lifecycle'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, ctx: RouteContext): Promise<Response> {
  const { id } = await ctx.params
  try {
    return NextResponse.json(await getPaacWorktreeLifecycleSummary(id))
  } catch (error) {
    return projectWorktreeErrorResponse(error, 'Failed to load project worktree lifecycle summary')
  }
}

function projectWorktreeErrorResponse(error: unknown, fallback: string): Response {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
