import { NextResponse } from 'next/server'

import { getTenantContextSummary } from '@/server/tenant-context'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getTenantContextSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
