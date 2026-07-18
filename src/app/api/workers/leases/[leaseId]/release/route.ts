import { NextRequest, NextResponse } from 'next/server'

import {
  WorkerRegistryServiceError,
  releaseLease,
} from '@/server/worker-registry-service'

interface RouteContext {
  params: Promise<{ leaseId: string }>
}

export async function POST(_req: NextRequest, ctx: RouteContext) {
  const { leaseId } = await ctx.params

  try {
    const lease = await releaseLease(leaseId)
    return NextResponse.json({ lease })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof WorkerRegistryServiceError
        ? err.code === 'LEASE_NOT_FOUND'
          ? 404
          : err.code === 'LEASE_ALREADY_RELEASED'
            ? 409
            : 500
        : 500
    return NextResponse.json({ error: message }, { status })
  }
}
