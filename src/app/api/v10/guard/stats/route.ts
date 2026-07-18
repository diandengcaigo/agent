// ─── V10 WP5 Governance: GET /api/v10/guard/stats ───
// Returns aggregated guard protection statistics.

import { NextResponse } from 'next/server'

import { getGuardService } from '@/server/guard/guard-service'

// ─── GET ─────────────────────────────────────────────────────

export async function GET() {
  try {
    const guardService = getGuardService()
    const stats = guardService.getStats()

    return NextResponse.json({
      ...stats,
      timestamp: Date.now(),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return NextResponse.json(
      { error: 'Failed to retrieve guard stats', detail: message },
      { status: 500 },
    )
  }
}
