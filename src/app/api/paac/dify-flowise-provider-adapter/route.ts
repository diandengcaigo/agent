import { NextResponse } from 'next/server'

import { getDifyFlowiseProviderAdapterSummary } from '@/server/dify-flowise-provider-adapter'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getDifyFlowiseProviderAdapterSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
