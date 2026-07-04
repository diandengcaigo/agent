import { NextResponse } from 'next/server'

import { getAgentEvalGateSummary } from '@/server/agent-eval-gate'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getAgentEvalGateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
