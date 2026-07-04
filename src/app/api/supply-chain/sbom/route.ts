import { NextResponse } from 'next/server'

import { getSupplyChainSbomFragment } from '@/server/supply-chain-sbom'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getSupplyChainSbomFragment())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
