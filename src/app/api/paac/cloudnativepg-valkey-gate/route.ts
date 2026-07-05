import { NextResponse } from 'next/server'

import { getCloudNativePGValkeyGateSummary } from '@/server/cloudnativepg-valkey-gate'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getCloudNativePGValkeyGateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
