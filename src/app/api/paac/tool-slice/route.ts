import { NextResponse } from 'next/server'

import { getPaacToolSlice } from '@/server/paac-tool-slice'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getPaacToolSlice())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
