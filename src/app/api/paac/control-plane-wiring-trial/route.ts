import { NextResponse } from 'next/server'

import { getControlPlaneWiringTrialSummary } from '@/server/paac-control-plane-wiring-trial'

export async function GET() {
  return NextResponse.json(getControlPlaneWiringTrialSummary())
}
