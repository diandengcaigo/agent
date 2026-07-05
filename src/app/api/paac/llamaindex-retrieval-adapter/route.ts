import { NextResponse } from 'next/server'

import { getLlamaIndexRetrievalAdapterSummary } from '@/server/llamaindex-retrieval-adapter'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getLlamaIndexRetrievalAdapterSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
