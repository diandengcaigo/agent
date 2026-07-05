import { NextResponse } from 'next/server'

import { getWorker, WorkerRegistryServiceError } from '@/server/worker-registry-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  try {
    const worker = await getWorker(id)
    return NextResponse.json({ worker })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status = err instanceof WorkerRegistryServiceError && err.code === 'WORKER_NOT_FOUND' ? 404 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
