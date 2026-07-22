import { NextResponse } from 'next/server'

import { getGraphRuntimeGateSnapshot } from '@/server/graph-runtime-gate-service'

export const runtime = 'nodejs'

export async function GET() {
  const graphRuntimeGate = await getGraphRuntimeGateSnapshot()
  return NextResponse.json({ graphRuntimeGate })
}
