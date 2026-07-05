import { NextResponse } from 'next/server'

import { listLeases, listWorkers, WorkerRegistryServiceError } from '@/server/worker-registry-service'

export async function GET() {
  try {
    const workers = await listWorkers()
    return NextResponse.json({ workers })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
