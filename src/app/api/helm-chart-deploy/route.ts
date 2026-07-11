import { NextResponse } from 'next/server'

import { buildHelmChartDeploySummary } from '@/server/helm-chart'

export async function GET() {
  return NextResponse.json(buildHelmChartDeploySummary())
}
