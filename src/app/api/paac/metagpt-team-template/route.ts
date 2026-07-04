import { NextResponse } from 'next/server'

import { getMetaGPTTeamTemplateSummary } from '@/server/metagpt-team-template'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getMetaGPTTeamTemplateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
