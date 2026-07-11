import { NextResponse } from 'next/server'

import { loadTrustedMarketplaceSnapshot } from '@/server/trusted-marketplace-service'

export async function GET() {
  const snapshot = await loadTrustedMarketplaceSnapshot()
  return NextResponse.json(snapshot)
}
