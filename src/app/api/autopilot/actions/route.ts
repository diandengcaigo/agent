import { NextResponse } from 'next/server'

import { getAutopilotActionGateSnapshot } from '@/server/autopilot-action-gate-service'

export const runtime = 'nodejs'

export async function GET() {
  const actionGate = await getAutopilotActionGateSnapshot()
  return NextResponse.json({ actionGate })
}
