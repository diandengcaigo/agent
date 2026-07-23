import { NextResponse } from 'next/server'

import {
  GraphRuntimeGateServiceError,
  previewCheckpointReplay,
} from '@/server/graph-runtime-gate-service'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const url = new URL(req.url)
  const projectId = url.searchParams.get('projectId')?.trim() ?? ''
  const checkpointId = url.searchParams.get('checkpointId')?.trim() || null
  if (!projectId) {
    return NextResponse.json({ error: 'projectId is required' }, { status: 400 })
  }

  try {
    const replay = await previewCheckpointReplay({ projectId, checkpointId })
    return NextResponse.json({ replay })
  } catch (err) {
    if (err instanceof GraphRuntimeGateServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.code === 'GRAPH_RUNTIME_PROJECT_NOT_FOUND' ? 404 : 400 },
      )
    }
    return NextResponse.json({ error: 'Failed to preview checkpoint replay' }, { status: 500 })
  }
}
