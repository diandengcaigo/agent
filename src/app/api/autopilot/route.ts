import { NextResponse } from 'next/server'

import { getAutopilotTriageSnapshot } from '@/server/autopilot-triage-service'

export async function GET() {
  const autopilot = await getAutopilotTriageSnapshot()
  return NextResponse.json({ autopilot })
}
