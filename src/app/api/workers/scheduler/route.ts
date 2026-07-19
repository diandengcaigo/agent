import { NextResponse } from 'next/server'

import { getRunnerSchedulerSnapshot } from '@/server/runner-scheduler-service'

export async function GET() {
  const scheduler = await getRunnerSchedulerSnapshot()
  return NextResponse.json({ scheduler })
}
