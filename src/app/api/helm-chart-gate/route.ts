import { NextResponse } from 'next/server'

import { buildHelmChartGateSummary } from '@/server/helm-chart'

export async function GET() {
  return NextResponse.json(buildHelmChartGateSummary())
}
