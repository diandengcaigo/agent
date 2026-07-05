import { NextResponse } from 'next/server'

import { getSupplyChainSummary } from '@/server/supply-chain-summary'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getSupplyChainSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
