import { NextResponse } from 'next/server'

import { getSupplyChainGateSummary } from '@/server/supply-chain-gate'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getSupplyChainGateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
