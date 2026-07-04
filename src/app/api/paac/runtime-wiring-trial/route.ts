import { NextResponse } from 'next/server'

import { getRuntimeWiringTrialSummary } from '@/server/paac-runtime-wiring-trial'

export async function GET() {
  return NextResponse.json(getRuntimeWiringTrialSummary())
}
