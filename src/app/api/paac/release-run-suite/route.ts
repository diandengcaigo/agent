import { NextResponse } from 'next/server'

import { getPaacReleaseRunSuiteSummary } from '@/server/paac-release-run-suite'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getPaacReleaseRunSuiteSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
