import { NextResponse } from 'next/server'

import { getPaacStandardAcceptanceSuiteSummary } from '@/server/paac-standard-acceptance-suite'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getPaacStandardAcceptanceSuiteSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
