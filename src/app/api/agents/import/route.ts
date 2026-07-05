import { NextRequest, NextResponse } from 'next/server'

import { statusForErrorMessage } from '@/server/api-error'
import { importAgentConfig } from '@/server/agent-config-service'

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  try {
    const agent = await importAgentConfig(raw)
    return NextResponse.json({ agent }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}
