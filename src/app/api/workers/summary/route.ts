import { NextResponse } from 'next/server'

import { getWorkerSummary } from '@/server/worker-registry-service'

export async function GET() {
  try {
    const summary = await getWorkerSummary()
    return NextResponse.json({ summary })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
