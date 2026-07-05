import { NextResponse } from 'next/server'

import { getSpireSummary } from '@/server/spire-summary'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getSpireSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
