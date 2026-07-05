import { NextResponse } from 'next/server'

import { getOpenAIAgentsSdkAdapterSummary } from '@/server/openai-agents-sdk-adapter'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getOpenAIAgentsSdkAdapterSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
