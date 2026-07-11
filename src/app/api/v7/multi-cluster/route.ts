import { NextResponse } from 'next/server'

import { loadMultiClusterSnapshot } from '@/server/multi-cluster-service'

export async function GET() {
  const snapshot = await loadMultiClusterSnapshot()
  return NextResponse.json(snapshot)
}
