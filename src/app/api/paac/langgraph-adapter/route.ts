import { NextResponse } from 'next/server'

import { getLangGraphAdapterSummary } from '@/server/langgraph-adapter'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getLangGraphAdapterSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
