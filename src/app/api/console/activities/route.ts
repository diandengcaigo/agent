import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const { db, schema } = await import('@/db/client')
    const { desc } = await import('drizzle-orm')

    const activities = db
      .select({
        id: schema.projectEvents.id,
        type: schema.projectEvents.type,
        projectId: schema.projectEvents.projectId,
        createdAt: schema.projectEvents.createdAt,
      })
      .from(schema.projectEvents)
      .orderBy(desc(schema.projectEvents.createdAt))
      .limit(20)
      .all()

    return NextResponse.json({ activities })
  } catch {
    return NextResponse.json({ activities: [] })
  }
}
