import { NextResponse } from 'next/server'

import { getConsoleDashboardSnapshot } from '@/server/console-dashboard-service'

export async function GET() {
  try {
    const snapshot = await getConsoleDashboardSnapshot()
    return NextResponse.json(snapshot)
  } catch {
    return NextResponse.json(
      {
        health: {
          totalProjects: 0,
          runningTasks: 0,
          pendingApprovals: 0,
          activeWorkers: 0,
          idleWorkers: 0,
          offlineWorkers: 0,
          totalWorkers: 0,
          uptime: process.uptime(),
        },
        activities: [],
      },
      { status: 200 },
    )
  }
}
