import { NextResponse } from 'next/server'

import { getHelmChartGateSummary } from '@/server/helm-chart-gate'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getHelmChartGateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
