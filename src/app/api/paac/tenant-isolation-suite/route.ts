import { NextResponse } from 'next/server'

import { getTenantIsolationSuiteSummary } from '@/server/tenant-isolation-suite'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getTenantIsolationSuiteSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
