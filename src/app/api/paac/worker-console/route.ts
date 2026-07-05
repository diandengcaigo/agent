import { NextResponse } from 'next/server'

import { getPaacWorkerConsoleSummary } from '@/server/paac-worker-console'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getPaacWorkerConsoleSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
