import { NextResponse } from 'next/server'

import { getA2ARuntimeGatewaySummary } from '@/server/a2a-runtime-gateway'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getA2ARuntimeGatewaySummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
