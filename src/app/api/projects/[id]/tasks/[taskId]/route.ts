import { NextResponse } from 'next/server'

import { taskRouteError } from '@/server/project-task-route-errors'
import { getProjectWorkspaceTask, getProjectWorkspaceTaskDetailSources } from '@/server/project-workspace'
import { toTaskDetail } from '@/server/roadmap-domain-projections'

interface RouteContext {
  params: Promise<{ id: string; taskId: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id, taskId } = await ctx.params
  const task = await getProjectWorkspaceTask(id, taskId)
  if (!task) {
    return taskRouteError('NOT_FOUND', 'Project task not found', 404, { taskId })
  }
  const sources = await getProjectWorkspaceTaskDetailSources(id, taskId)
  return NextResponse.json({ taskDetail: toTaskDetail(task, sources) })
}
