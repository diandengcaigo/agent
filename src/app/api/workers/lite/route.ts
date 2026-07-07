import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

import {
  WorkerLiteServiceError,
  getWorkerStatus,
  registerWorker,
  workerHeartbeat,
} from '@/server/worker-lite-service'

// ─── POST /api/workers/lite/register ──────────────────────────
// Register a new worker node
export async function POST(req: NextRequest) {
  const url = new URL(req.url)
  const action = url.searchParams.get('action')

  if (action === 'register') {
    return handleRegister(req)
  }
  if (action === 'heartbeat') {
    return handleHeartbeat(req)
  }

  return NextResponse.json(
    { error: `Unknown action: ${action}. Supported actions: register, heartbeat` },
    { status: 400 },
  )
}

async function handleRegister(req: NextRequest) {
  try {
    const body = await req.json()
    const { name, kind, endpoint, capabilities, cpuPercent, memoryUsedMb, memoryTotalMb } = body

    if (!name || typeof name !== 'string') {
      return NextResponse.json({ error: 'name is required and must be a string' }, { status: 400 })
    }

    const worker = await registerWorker({
      name,
      kind,
      endpoint,
      capabilities,
      cpuPercent,
      memoryUsedMb,
      memoryTotalMb,
    })

    return NextResponse.json({ worker }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

async function handleHeartbeat(req: NextRequest) {
  try {
    const body = await req.json()
    const { workerId, cpuPercent, memoryUsedMb, status } = body

    if (!workerId || typeof workerId !== 'string') {
      return NextResponse.json({ error: 'workerId is required and must be a string' }, { status: 400 })
    }

    const worker = await workerHeartbeat(workerId, {
      cpuPercent,
      memoryUsedMb,
      status,
    })

    return NextResponse.json({ worker })
  } catch (err) {
    if (err instanceof WorkerLiteServiceError && err.code === 'WORKER_NOT_FOUND') {
      return NextResponse.json({ error: err.message }, { status: 404 })
    }
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

// ─── GET /api/workers/lite/status ─────────────────────────────
// Get all workers status (including heartbeat info)
export async function GET() {
  try {
    const workers = await getWorkerStatus()
    return NextResponse.json({ workers })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
