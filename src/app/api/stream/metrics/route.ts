import { NextResponse } from 'next/server'

import { eventBus } from '@/server/event-bus'

export async function GET() {
  return NextResponse.json({
    stream: eventBus.getMetrics(),
    timestamp: Date.now(),
  })
}
