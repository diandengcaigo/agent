import { NextResponse } from 'next/server'

import { getAgentScopeContractSpikeSummary } from '@/server/agentscope-contract-spike'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getAgentScopeContractSpikeSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
