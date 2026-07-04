import { NextResponse } from 'next/server'

import { getPaacToolSliceGateSummary } from '@/server/paac-tool-slice-gate'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getPaacToolSliceGateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
