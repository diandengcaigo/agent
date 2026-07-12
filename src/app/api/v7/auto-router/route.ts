import { NextResponse } from 'next/server'

import { loadAutoRouterSnapshot } from '@/server/auto-router-service'

export async function GET() {
  const snapshot = await loadAutoRouterSnapshot()
  return NextResponse.json(snapshot)
}
