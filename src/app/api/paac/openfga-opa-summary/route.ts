import { NextResponse } from 'next/server'

import { getOpenFgaOpaSummary } from '@/server/openfga-opa-summary'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getOpenFgaOpaSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
