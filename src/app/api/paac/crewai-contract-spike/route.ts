import { NextResponse } from 'next/server'

import { getCrewAIContractSpikeSummary } from '@/server/crewai-contract-spike'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getCrewAIContractSpikeSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
