import { NextResponse } from 'next/server'

import { getArtifactStoreGateSummary } from '@/server/artifact-store-gate'

export async function GET() {
  const summary = await getArtifactStoreGateSummary()
  return NextResponse.json(summary)
}
