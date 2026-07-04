import { NextResponse } from 'next/server'

import { getObservabilityGateSummary } from '@/server/observability-gate'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getObservabilityGateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
