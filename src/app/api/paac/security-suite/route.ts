import { NextResponse } from 'next/server'

import { getSecuritySuiteSummary } from '@/server/security-suite'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getSecuritySuiteSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
