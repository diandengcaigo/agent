import { NextResponse } from 'next/server'

import { getAgentRuntimePortSummary } from '@/server/agent-runtime-port-summary'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getAgentRuntimePortSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
