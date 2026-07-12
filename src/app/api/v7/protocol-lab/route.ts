import { NextResponse } from 'next/server'

import { loadProtocolLabSnapshot } from '@/server/protocol-lab-service'

export async function GET() {
  const snapshot = await loadProtocolLabSnapshot()
  return NextResponse.json(snapshot)
}
