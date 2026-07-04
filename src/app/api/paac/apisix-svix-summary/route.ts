import { NextResponse } from 'next/server'

import { getApisixSvixSummary } from '@/server/apisix-svix-summary'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getApisixSvixSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
