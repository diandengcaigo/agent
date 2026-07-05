import { NextResponse } from 'next/server'

import { statusForErrorMessage } from '@/server/api-error'
import { exportAgentConfig } from '@/server/agent-config-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  try {
    const payload = await exportAgentConfig(id)
    return NextResponse.json({ payload })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}
