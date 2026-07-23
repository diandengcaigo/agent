import { NextResponse } from 'next/server'

import {
  compileApprovedGraphDraft,
  GraphRuntimeGateServiceError,
} from '@/server/graph-runtime-gate-service'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const url = new URL(req.url)
  const projectId = url.searchParams.get('projectId')?.trim() ?? ''
  const approvalId = url.searchParams.get('approvalId')?.trim() || null
  if (!projectId) {
    return NextResponse.json({ error: 'projectId is required' }, { status: 400 })
  }

  try {
    const compile = await compileApprovedGraphDraft({ projectId, approvalId })
    return NextResponse.json({ compile })
  } catch (err) {
    if (err instanceof GraphRuntimeGateServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        {
          status:
            err.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ||
            err.code === 'GRAPH_RUNTIME_DRAFT_NOT_FOUND' ||
            err.code === 'GRAPH_RUNTIME_SAVED_DRAFT_NOT_FOUND'
              ? 404
              : 400,
        },
      )
    }
    return NextResponse.json({ error: 'Failed to compile graph draft plan' }, { status: 500 })
  }
}
