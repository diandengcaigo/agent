import { NextResponse } from 'next/server'

import { getPaacControlPlaneWiringExpansionSummary } from '@/server/paac-control-plane-wiring-expansion'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getPaacControlPlaneWiringExpansionSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
