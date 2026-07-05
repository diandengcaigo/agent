import { NextResponse } from 'next/server'

import { getUsageSummary } from '@/server/usage-summary'

export async function GET() {
  return NextResponse.json(await getUsageSummary())
}
