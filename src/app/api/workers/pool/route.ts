import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { WorkerPool } from '@/server/cloud/worker-pool'

// Singleton worker pool instance (in-memory for now; production would use Redis/DB)
const workerPool = new WorkerPool()

// GET /api/workers/pool — list all registered workers and their status
export async function GET() {
  try {
    const workers = workerPool.getWorkers()
    const workerList = Array.from(workers.values()).map((w) => ({
      workerId: w.workerId,
      tags: w.tags,
      capacity: w.capacity,
      activeTasks: Array.from(w.activeTasks),
      healthy: w.healthy,
      lastHeartbeat: w.lastHeartbeat,
    }))
    return NextResponse.json({ workers: workerList })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

const RegisterWorkerBody = z.object({
  workerId: z.string().min(1),
  tags: z.array(z.string()).default([]),
  capacity: z.number().int().min(1).default(1),
})

// POST /api/workers/pool — route to register or heartbeat based on action
export async function POST(req: NextRequest) {
  const { pathname } = new URL(req.url)
  const action = pathname.endsWith('/register')
    ? 'register'
    : pathname.endsWith('/heartbeat')
      ? 'heartbeat'
      : 'register' // default: register

  const raw = await req.json().catch(() => null)
  if (!raw) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  if (action === 'register') {
    const parsed = RegisterWorkerBody.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
    }

    try {
      workerPool.registerWorker(
        parsed.data.workerId,
        parsed.data.tags,
        parsed.data.capacity,
      )
      return NextResponse.json({
        ok: true,
        workerId: parsed.data.workerId,
      }, { status: 201 })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      return NextResponse.json({ error: message }, { status: 500 })
    }
  }

  if (action === 'heartbeat') {
    const HeartbeatBody = z.object({
      workerId: z.string().min(1),
    })
    const parsed = HeartbeatBody.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
    }

    try {
      workerPool.heartbeat(parsed.data.workerId)
      return NextResponse.json({ ok: true, workerId: parsed.data.workerId })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      return NextResponse.json({ error: message }, { status: 500 })
    }
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}
