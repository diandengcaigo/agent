import { NextResponse } from 'next/server'

import { getConsoleActivityFeed } from '@/server/console-dashboard-service'

export async function GET() {
  try {
    return NextResponse.json({ activities: await getConsoleActivityFeed() })
  } catch {
    return NextResponse.json({ activities: [] })
  }
}
