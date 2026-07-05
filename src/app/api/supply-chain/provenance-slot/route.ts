import { NextResponse } from 'next/server'

import { getSupplyChainProvenanceSlot } from '@/server/supply-chain-provenance-slot'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getSupplyChainProvenanceSlot())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
