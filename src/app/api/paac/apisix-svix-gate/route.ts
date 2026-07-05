import { NextResponse } from 'next/server'

import { getApisixSvixGateSummary } from '@/server/apisix-svix-gate'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getApisixSvixGateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
