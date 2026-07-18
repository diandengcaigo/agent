import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { listLeases } from '@/server/worker-registry-service'

const ListLeasesBody = z.object({
  workerId: z.string().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json().catch(() => ({}))
    const parsed = ListLeasesBody.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
    }

    const leases = await listLeases(parsed.data.workerId)
    return NextResponse.json({ leases })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
