import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  WorkerRegistryServiceError,
  renewLease,
} from '@/server/worker-registry-service'

interface RouteContext {
  params: Promise<{ leaseId: string }>
}

const RenewBody = z.object({
  durationMs: z.number().min(1000).max(7 * 24 * 60 * 60 * 1000),
})

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { leaseId } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = RenewBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const lease = await renewLease(leaseId, parsed.data.durationMs)
    return NextResponse.json({ lease })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof WorkerRegistryServiceError
        ? err.code === 'LEASE_NOT_FOUND'
          ? 404
          : err.code === 'LEASE_ALREADY_RELEASED' || err.code === 'LEASE_EXPIRED'
            ? 409
            : 500
        : 500
    return NextResponse.json({ error: message }, { status })
  }
}
