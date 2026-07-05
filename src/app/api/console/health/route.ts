import { NextResponse } from 'next/server'
import { db, schema } from '@/db/client'
import { count, desc, eq, sql } from 'drizzle-orm'

export async function GET() {
  try {
    const [projectCount] = db
      .select({ total: count() })
      .from(schema.projects)
      .all()

    const [taskCount] = db
      .select({ total: count() })
      .from(schema.projectTasks)
      .where(eq(schema.projectTasks.status, 'pending'))
      .all()

    const [approvalCount] = db
      .select({ total: count() })
      .from(schema.projectApprovals)
      .where(eq(schema.projectApprovals.status, 'pending'))
      .all()

    const [workerCount] = db
      .select({ total: count() })
      .from(schema.workerNodes)
      .where(eq(schema.workerNodes.status, 'online'))
      .all()

    return NextResponse.json({
      projects: projectCount?.total ?? 0,
      pendingTasks: taskCount?.total ?? 0,
      pendingApprovals: approvalCount?.total ?? 0,
      onlineWorkers: workerCount?.total ?? 0,
      uptime: process.uptime(),
    })
  } catch {
    return NextResponse.json(
      {
        projects: 0,
        pendingTasks: 0,
        pendingApprovals: 0,
        onlineWorkers: 0,
        uptime: process.uptime(),
      },
      { status: 200 }
    )
  }
}
