import { NextResponse } from 'next/server'

import { getRuntimeBenchmarkFinalBom } from '@/server/runtime-benchmark-final-bom'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getRuntimeBenchmarkFinalBom())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
