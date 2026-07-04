import { NextResponse } from 'next/server'

import { getOpenBaoEsoGateSummary } from '@/server/openbao-eso-gate'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getOpenBaoEsoGateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
