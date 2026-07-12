import { NextResponse } from 'next/server'

import { loadGlobalEventFabricSnapshot } from '@/server/global-event-fabric-service'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const snapshot = await loadGlobalEventFabricSnapshot()
    return NextResponse.json(snapshot)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
