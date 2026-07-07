/**
 * POST   /api/projects/:id/export
 *
 * 项目导出 API — 触发异步导出。
 *
 * GET 查询与下载端点位于同一目录下的 [exportJobId]/route.ts。
 */

import { NextResponse } from 'next/server'

import {
  exportProject,
  exportAudit,
  exportArtifactBundle,
} from '@/server/export-service'

// ─── 类型 ─────────────────────────────────────────────────────

interface IdParam {
  params: Promise<{ id: string }>
}

// ─── POST /api/projects/:id/export ────────────────────────────

/**
 * 触发项目导出。
 *
 * Body (JSON):
 *   - type: 'project' | 'audit' | 'artifact'（必填）
 *   - format?: 'json' | 'csv'（仅 audit 类型有效，默认 json）
 *   - artifactId?: string（仅 artifact 类型必填）
 */
export async function POST(request: Request, ctx: IdParam) {
  const { id } = await ctx.params

  try {
    const body: Record<string, unknown> = await request.json().catch(() => ({}))
    const exportType = String(body.type ?? '')

    if (!['project', 'audit', 'artifact'].includes(exportType)) {
      return NextResponse.json(
        { error: `Invalid export type: "${exportType}". Must be one of: project, audit, artifact` },
        { status: 400 },
      )
    }

    switch (exportType) {
      case 'project': {
        const { payload, job } = await exportProject(id)
        return NextResponse.json({
          job: serializeJob(job),
          payload,
          message: 'Project export completed',
        })
      }

      case 'audit': {
        const format = body.format === 'csv' ? 'csv' : 'json'
        const { data, contentType, filename, job } = await exportAudit(id, format)
        // 对小型导出直接内联；大数据量应走 download
        return NextResponse.json({
          job: serializeJob(job),
          data,
          contentType,
          filename,
          message: `Audit export completed (${format})`,
        })
      }

      case 'artifact': {
        const artifactId = body.artifactId
        if (!artifactId || typeof artifactId !== 'string') {
          return NextResponse.json(
            { error: 'artifactId is required for artifact export' },
            { status: 400 },
          )
        }
        const { buffer, filename, job } = await exportArtifactBundle(artifactId)
        return new NextResponse(new Uint8Array(buffer), {
          headers: {
            'Content-Type': 'application/zip',
            'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"`,
            'X-Export-Job-Id': job.id,
          },
        })
      }

      default:
        return NextResponse.json({ error: 'Unsupported export type' }, { status: 400 })
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[api/projects/export]', err)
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
