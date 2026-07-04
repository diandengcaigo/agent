import { NextResponse } from 'next/server'

import { getLongHorizonOpsSummary } from '@/server/long-horizon-ops'

export async function GET(): Promise<Response> {
  try {
    const snapshot = await getLongHorizonOpsSummary()
    return NextResponse.json({ ...snapshot, snapshot })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
