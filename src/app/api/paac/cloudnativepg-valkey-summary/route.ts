import { NextResponse } from 'next/server'

import { getCloudNativePGValkeySummary } from '@/server/cloudnativepg-valkey-summary'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getCloudNativePGValkeySummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
