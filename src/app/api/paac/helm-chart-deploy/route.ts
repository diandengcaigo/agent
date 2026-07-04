import { NextResponse } from 'next/server'

import { getHelmChartDeploySummary } from '@/server/helm-chart-deploy'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getHelmChartDeploySummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
