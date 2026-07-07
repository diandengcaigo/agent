/**
 * GET    /api/projects/:id/export/:exportJobId
 *
 * 项目导出状态查询 API — 查看导出任务状态。
 */

import { NextResponse } from 'next/server'

import { getExportJob } from '@/server/export-service'

// ─── 类型 ─────────────────────────────────────────────────────

interface JobIdParam {
  params: Promise<{ id: string; exportJobId: string }>
}

// ─── GET /api/projects/:id/export/:exportJobId ────────────────

/**
 * 查看导出任务状态。
 */
export async function GET(_request: Request, ctx: JobIdParam) {
  const { exportJobId } = await ctx.params

  try {
    const job = await getExportJob(exportJobId)
    if (!job) {
      return NextResponse.json({ error: 'Export job not found' }, { status: 404 })
    }
    return NextResponse.json({ job: serializeJob(job) })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

// ─── Serializer ──────────────────────────────────────────────

function serializeJob(job: {
  id: string
  projectId: string | null
  exportType: string
  status: string
  filePath: string | null
  fileSize: number | null
  redactionLevel: string
  error: string | null
  createdAt: number
  completedAt: number | null
}) {
  return {
    id: job.id,
    projectId: job.projectId,
    exportType: job.exportType,
    status: job.status,
    filePath: job.filePath,
    fileSize: job.fileSize,
    redactionLevel: job.redactionLevel,
    error: job.error,
    createdAt: job.createdAt,
    completedAt: job.completedAt,
  }
}
