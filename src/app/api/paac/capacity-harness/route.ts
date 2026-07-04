import { NextResponse } from 'next/server'

import { getCapacityHarnessSummary } from '@/server/capacity-harness'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getCapacityHarnessSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
