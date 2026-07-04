import { NextResponse } from 'next/server'

import { getChaosSuiteSummary } from '@/server/chaos-suite'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getChaosSuiteSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
