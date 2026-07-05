import { NextResponse } from 'next/server'

import { getSpireGateSummary } from '@/server/spire-gate'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getSpireGateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
