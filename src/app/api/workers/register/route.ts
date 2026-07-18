import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { registerWorker } from '@/server/worker-registry-service'

const RegisterBody = z.object({
  name: z.string().min(1),
  kind: z.enum(['local', 'cloud_vm', 'team_machine', 'home_server']).optional(),
  endpoint: z.string().optional(),
  capabilities: z.array(z.string()).optional(),
  cpuPercent: z.number().min(0).max(100).optional(),
  memoryUsedMb: z.number().min(0).optional(),
  memoryTotalMb: z.number().min(0).optional(),
})

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = RegisterBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const worker = await registerWorker(parsed.data)
    return NextResponse.json({ worker }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
