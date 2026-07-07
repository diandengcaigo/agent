import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const query = await import('@/db/client')
    const drizzle = await import('drizzle-orm')
    const { eq, count } = drizzle
    const db = query.db
    const schema = query.schema

    const [projectCount] = db
      .select({ total: count() })
      .from(schema.projects)
      .all()

    const pendingStatusDrizzle = drizzle.sql`'pending'`

    const [taskCount] = db
      .select({ total: count() })
      .from(schema.projectTasks)
      .where(drizzle.sql`${schema.projectTasks.status} = ${pendingStatusDrizzle}`)
      .all()

    const pendingApproval = drizzle.sql`'REQUESTED'`
    const [approvalCount] = db
      .select({ total: count() })
      .from(schema.projectApprovals)
      .where(drizzle.sql`${schema.projectApprovals.status} = ${pendingApproval}`)
      .all()

    const onlineStatus = drizzle.sql`'online'`
    const [workerCount] = db
      .select({ total: count() })
      .from(schema.workerNodes)
      .where(drizzle.sql`${schema.workerNodes.status} = ${onlineStatus}`)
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
