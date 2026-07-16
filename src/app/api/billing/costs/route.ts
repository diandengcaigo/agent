/**
 * Billing Costs API — V4 Beta.2
 *
 * REST endpoint for persistent cost history:
 * - GET /api/billing/costs?projectId=&from=&to=  — Query cost records
 */

import { NextRequest, NextResponse } from 'next/server'

import { listBillingCosts } from '@/server/billing/billing-ledger-service'

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url)
  const result = await listBillingCosts({
    projectId: searchParams.get('projectId'),
    from: searchParams.get('from'),
    to: searchParams.get('to'),
  })

  return NextResponse.json(result)
}
