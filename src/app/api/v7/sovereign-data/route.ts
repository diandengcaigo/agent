import { NextResponse } from 'next/server'

import { loadSovereignDataSnapshot } from '@/server/sovereign-data-service'

export async function GET() {
  const snapshot = await loadSovereignDataSnapshot()
  return NextResponse.json(snapshot)
}
