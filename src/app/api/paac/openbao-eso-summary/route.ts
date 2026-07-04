import { NextResponse } from 'next/server'

import { getOpenBaoEsoSummary } from '@/server/openbao-eso-summary'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getOpenBaoEsoSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
