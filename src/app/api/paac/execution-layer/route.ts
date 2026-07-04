import { NextResponse } from 'next/server'

import { getPaacExecutionLayerSummary } from '@/server/paac-execution-layer'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getPaacExecutionLayerSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
