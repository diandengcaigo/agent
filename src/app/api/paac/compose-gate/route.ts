import { NextResponse } from 'next/server'

import { getPaacComposeGateSummary } from '@/server/paac-compose-gate'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getPaacComposeGateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
