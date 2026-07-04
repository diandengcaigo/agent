import { NextResponse } from 'next/server'

import { getOpenFgaOpaGateSummary } from '@/server/openfga-opa-gate'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getOpenFgaOpaGateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
