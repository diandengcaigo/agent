import { NextResponse } from 'next/server'

import { getObservabilitySummary } from '@/server/observability-summary'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getObservabilitySummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
