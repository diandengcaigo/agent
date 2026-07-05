import { NextResponse } from 'next/server'

import { getProviderSmokeMatrixSummary } from '@/server/provider-smoke-matrix'

export async function GET() {
  return NextResponse.json(getProviderSmokeMatrixSummary())
}
