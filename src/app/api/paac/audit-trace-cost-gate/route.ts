import { NextResponse } from 'next/server'

import { getAuditTraceCostGateSummary } from '@/server/audit-trace-cost-gate'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getAuditTraceCostGateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
