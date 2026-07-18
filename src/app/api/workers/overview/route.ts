import { NextResponse } from 'next/server'

import { listWorkers, listLeases, getWorkerSummary } from '@/server/worker-registry-service'

/** GET /api/workers/overview — combined workers + leases + summary in one request */
export async function GET() {
  try {
    const [workers, leases, summary] = await Promise.all([
      listWorkers().catch(() => []),
      listLeases().catch(() => []),
      getWorkerSummary().catch(() => ({
        total: 0, online: 0, busy: 0, standby: 0, offline: 0, private: 0, leases: 0,
      })),
    ])

    return NextResponse.json({ workers, leases, summary })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 })
  }
}
