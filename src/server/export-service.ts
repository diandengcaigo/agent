/**
 * 导出服务
 * 支持项目导出、审计日志导出、产物包导出
 */

import { eq, inArray, and, desc, or, sql } from 'drizzle-orm'
import JSZip from 'jszip'

import { db, schema } from '@/db/client'
import { nanoid } from 'nanoid'

// ─── 类型定义 ─────────────────────────────────────────────────

export interface ProjectExportPayload {
  project: Record<string, unknown>
  tasks: Record<string, unknown>[]
  taskDependencies: Record<string, unknown>[]
  events: Record<string, unknown>[]
  releaseManifests: Record<string, unknown>[]
  artifacts: Record<string, unknown>[]
  exportedAt: number
}

export interface AuditExportRow {
  id: string
  projectId: string | null
  entityType: string
  entityId: string
  action: string
  actorId: string | null
  metadata: Record<string, unknown> | null
  eventOrdinal: number
  createdAt: number
}

export interface ArtifactBundleExport {
  artifact: Record<string, unknown>
  files: Record<string, string>
  readme: string
}

export interface ExportJobRow {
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
}

// ─── Secrets 脱敏 ──────────────────────────────────────────────

const SECRET_PATTERNS = [
  /(api[_-]?key|apikey|secret|token|password|credential|auth)[=: ]+['"]?[A-Za-z0-9_\-\.]{8,}['"]?/gi,
  /(Authorization|X-API-Key|Bearer)[=: ]+[A-Za-z0-9_\-\.]{8,}/gi,
  /(['"]?sk-[A-Za-z0-9]{20,}['"]?)/g,
  /(['"]?[A-Za-z0-9+/=]{40,}['"]?)/g,
]

function redactSecrets(value: string): string {
  let result = value
  for (const pattern of SECRET_PATTERNS) {
    result = result.replace(pattern, (match) => {
      // 保留 label 前缀但替换值部分
      const colonIdx = match.indexOf(':')
      const eqIdx = match.indexOf('=')
      const spaceIdx = match.indexOf(' ')
      if (colonIdx > 0 && colonIdx < 10) {
        return match.slice(0, colonIdx + 1) + ' ***REDACTED***'
      }
      if (eqIdx > 0 && eqIdx < 20) {
        return match.slice(0, eqIdx + 1) + '***REDACTED***'
      }
      if (spaceIdx > 0 && spaceIdx < 20) {
        return match.slice(0, spaceIdx) + ' ***REDACTED***'
      }
      return '***REDACTED***'
    })
  }
  return result
}

function deepRedact(obj: unknown): unknown {
  if (typeof obj === 'string') return redactSecrets(obj)
  if (Array.isArray(obj)) return obj.map(deepRedact)
  if (obj && typeof obj === 'object') {
    const result: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(obj)) {
      result[key] = deepRedact(value)
    }
    return result
  }
  return obj
}

// ─── 1. exportProject ─────────────────────────────────────────

/**
 * 导出项目完整元数据：
 *   - 项目基本信息
 *   - TaskGraph（任务 + 依赖）
 *   - Artifact 快照
 *   - ReleaseManifest
 */
export async function exportProject(projectId: string): Promise<{
  payload: ProjectExportPayload
  job: ExportJobRow
}> {
  const project = await db.query.projects.findFirst({
    where: eq(schema.projects.id, projectId),
  })
  if (!project) {
    throw new Error(`Project not found: ${projectId}`)
  }

  const [tasks, events, manifests, artifacts] = await Promise.all([
    db.query.projectTasks.findMany({
      where: eq(schema.projectTasks.projectId, projectId),
    }),
    db.query.projectEvents.findMany({
      where: eq(schema.projectEvents.projectId, projectId),
      orderBy: [desc(schema.projectEvents.createdAt)],
      limit: 500,
    }),
    db.query.projectReleaseManifests.findMany({
      where: eq(schema.projectReleaseManifests.projectId, projectId),
    }),
    project.primaryConversationId
      ? db.query.artifacts.findMany({
          where: eq(schema.artifacts.conversationId, project.primaryConversationId),
          limit: 200,
        })
      : Promise.resolve([]),
  ])

  // 独立查询 task dependencies —— 避免子查询语法问题
  const taskIds = tasks.map((t) => t.id)
  const dependencies = taskIds.length > 0
    ? await db.query.projectTaskDependencies.findMany({
        where: inArray(schema.projectTaskDependencies.taskId, taskIds),
      })
    : []

  const payload: ProjectExportPayload = {
    project: deepRedact(project) as Record<string, unknown>,
    tasks: deepRedact(tasks) as Record<string, unknown>[],
    taskDependencies: deepRedact(dependencies) as Record<string, unknown>[],
    events: deepRedact(events) as Record<string, unknown>[],
    releaseManifests: deepRedact(manifests) as Record<string, unknown>[],
    artifacts: deepRedact(artifacts) as Record<string, unknown>[],
    exportedAt: Date.now(),
  }

  const job = await createExportJob(projectId, 'project', 'full')

  return { payload, job }
}

// ─── 2. exportAudit ───────────────────────────────────────────

/**
 * 导出审计日志，支持 CSV / JSON 格式，自动脱敏 secrets。
 *
 * @param projectId  项目 ID
 * @param format     输出格式 'json' | 'csv'（默认 json）
 */
export async function exportAudit(
  projectId: string,
  format: 'json' | 'csv' = 'json',
): Promise<{
  data: string
  contentType: string
  filename: string
  job: ExportJobRow
}> {
  const rows = await db.query.auditEvents.findMany({
    where: eq(schema.auditEvents.projectId, projectId),
    orderBy: [desc(schema.auditEvents.createdAt)],
    limit: 10000,
  })

  const sanitized: AuditExportRow[] = rows.map((row) => ({
    id: row.id,
    projectId: row.projectId,
    entityType: row.entityType,
    entityId: row.entityId,
    action: row.action,
    actorId: row.actorId,
    metadata: row.metadata ? (deepRedact(row.metadata) as Record<string, unknown>) : null,
    eventOrdinal: row.eventOrdinal,
    createdAt: row.createdAt,
  }))

  const timestamp = new Date().toISOString().slice(0, 10)
  const job = await createExportJob(projectId, 'audit', 'full')

  if (format === 'csv') {
    const header = 'id,projectId,entityType,entityId,action,actorId,eventOrdinal,createdAt\n'
    const body = sanitized
      .map((r) =>
        [
          escapeCsv(r.id),
          escapeCsv(r.projectId ?? ''),
          escapeCsv(r.entityType),
          escapeCsv(r.entityId),
          escapeCsv(r.action),
          escapeCsv(r.actorId ?? ''),
          r.eventOrdinal,
          r.createdAt,
        ].join(','),
      )
      .join('\n')
    return {
      data: header + body,
      contentType: 'text/csv; charset=utf-8',
      filename: `audit-${projectId}-${timestamp}.csv`,
      job,
    }
  }

  return {
    data: JSON.stringify(sanitized, null, 2),
    contentType: 'application/json; charset=utf-8',
    filename: `audit-${projectId}-${timestamp}.json`,
    job,
  }
}

// ─── 3. exportArtifactBundle ──────────────────────────────────

/**
 * 导出 Artifact 源码/文档/HTML 预览包（zip）。
 *
 *  - web_app：包含入口文件 + 所有源码 + HTML 预览
 *  - document：Markdown 文档 + 简要 HTML 包装
 *  - code_file：源码文件 + 语法高亮 HTML 包装
 *  - 其它类型：JSON dump
 */
export async function exportArtifactBundle(artifactId: string): Promise<{
  buffer: Buffer
  filename: string
  job: ExportJobRow
}> {
  const artifact = await db.query.artifacts.findFirst({
    where: eq(schema.artifacts.id, artifactId),
  })
  if (!artifact) {
    throw new Error(`Artifact not found: ${artifactId}`)
  }

  const content = artifact.content as Record<string, unknown> | null
  const safeName = sanitizeFileName(artifact.title || artifact.id)
  const zip = new JSZip()

  // 元数据
  zip.file(
    'artifact.json',
    JSON.stringify(
      {
        id: artifact.id,
        title: artifact.title,
        type: artifact.type,
        version: artifact.version,
        conversationId: artifact.conversationId,
        createdAt: artifact.createdAt,
        exportedAt: Date.now(),
      },
      null,
      2,
    ),
  )

  const type = artifact.type ?? 'unknown'

  if (type === 'web_app' && content && typeof content === 'object') {
    const files = (content as Record<string, unknown>).files as Record<string, string> | undefined
    const entry = (content as Record<string, unknown>).entry as string | undefined

    if (files) {
      for (const [name, body] of Object.entries(files)) {
        zip.file(name, body)
      }
    }

    // HTML 预览包装
    const htmlPreview = buildHtmlPreview(
      safeName,
      entry ?? 'index.html',
      files ?? {},
    )
    zip.file('preview.html', htmlPreview)

    zip.file(
      'README.txt',
      [
        `Artifact: ${artifact.title}`,
        `Type: web_app`,
        `Version: v${artifact.version}`,
        `Entry: ${entry ?? 'index.html'}`,
        ``,
        `打开 preview.html 可查看 HTML 预览。`,
        `导出时间: ${new Date().toISOString()}`,
      ].join('\n'),
    )
  } else if ((type === 'document' || type === 'code_file') && content && typeof content === 'object') {
    const bodyContent = (content as Record<string, unknown>).content as string | undefined
    const language = (content as Record<string, unknown>).language as string | undefined

    if (bodyContent) {
      zip.file(`content${type === 'document' ? '.md' : `.${language ?? 'txt'}`}`, bodyContent)
    }

    // HTML 包装文档预览
    const htmlDoc = [
      '<!DOCTYPE html><html><head><meta charset="utf-8">',
      `<title>${safeName}</title>`,
      '<style>body{font-family:sans-serif;max-width:800px;margin:auto;padding:2em;line-height:1.6}</style>',
      '</head><body>',
      `<h1>${safeName}</h1>`,
      '<hr>',
      bodyContent ? `<pre style="white-space:pre-wrap">${escapeHtml(bodyContent)}</pre>` : '<p>No content</p>',
      '</body></html>',
    ].join('\n')
    zip.file('preview.html', htmlDoc)

    zip.file(
      'README.txt',
      [
        `Artifact: ${artifact.title}`,
        `Type: ${type}`,
        `Version: v${artifact.version}`,
        ``,
        `打开 preview.html 可查看 HTML 预览。`,
        `导出时间: ${new Date().toISOString()}`,
      ].join('\n'),
    )
  } else {
    // 其它类型：JSON dump + 简单 HTML wrapper
    zip.file(
      'content.json',
      JSON.stringify(content ?? {}, null, 2),
    )
    zip.file(
      'preview.html',
      [
        '<!DOCTYPE html><html><head><meta charset="utf-8">',
        `<title>${safeName}</title>`,
        '<style>body{font-family:sans-serif;max-width:800px;margin:auto;padding:2em}</style>',
        '</head><body>',
        `<h1>${safeName}</h1>`,
        `<p>Type: ${type} | Version: v${artifact.version}</p>`,
        '<hr>',
        '<pre>',
        escapeHtml(JSON.stringify(content ?? {}, null, 2)),
        '</pre>',
        '</body></html>',
      ].join('\n'),
    )

    zip.file(
      'README.txt',
      [
        `Artifact: ${artifact.title}`,
        `Type: ${type}`,
        `Version: v${artifact.version}`,
        ``,
        `导出时间: ${new Date().toISOString()}`,
      ].join('\n'),
    )
  }

  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })

  const job = await createExportJob(null, 'artifact', 'full')

  return {
    buffer: Buffer.from(buffer),
    filename: `${safeName}-v${artifact.version}.zip`,
    job,
  }
}

// ─── Export Job Records ───────────────────────────────────────

async function createExportJob(
  projectId: string | null,
  exportType: string,
  redactionLevel: string,
): Promise<ExportJobRow> {
  const now = Date.now()
  const id = `exp_${nanoid(16)}`

  await db.insert(schema.exportJobs).values({
    id,
    project_id: projectId,
    export_type: exportType,
    status: 'completed',
    redaction_level: redactionLevel,
    created_at: now,
    completed_at: now,
  } as typeof schema.exportJobs.$inferInsert)

  return {
    id,
    projectId,
    exportType,
    status: 'completed',
    filePath: null,
    fileSize: null,
    redactionLevel,
    error: null,
    createdAt: now,
    completedAt: now,
  }
}

export async function getExportJob(jobId: string): Promise<ExportJobRow | null> {
  const row = await db.query.exportJobs.findFirst({
    where: eq(schema.exportJobs.id, jobId),
  })
  if (!row) return null
  return {
    id: row.id,
    projectId: row.project_id,
    exportType: row.export_type,
    status: row.status,
    filePath: row.file_path,
    fileSize: row.file_size,
    redactionLevel: row.redaction_level,
    error: row.error,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  }
}

export async function updateExportJobStatus(
  jobId: string,
  status: string,
  fields?: { filePath?: string; fileSize?: number; error?: string },
): Promise<void> {
  const updateData: Record<string, unknown> = { status }
  if (fields?.filePath !== undefined) updateData.file_path = fields.filePath
  if (fields?.fileSize !== undefined) updateData.file_size = fields.fileSize
  if (fields?.error !== undefined) updateData.error = fields.error
  if (status === 'completed' || status === 'failed') {
    updateData.completed_at = Date.now()
  }

  await db
    .update(schema.exportJobs)
    .set(updateData as typeof schema.exportJobs.$inferInsert)
    .where(eq(schema.exportJobs.id, jobId))
}

// ─── Utility helpers ──────────────────────────────────────────

function sanitizeFileName(name: string): string {
  return name
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 60)
    .trim()
}

function escapeCsv(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildHtmlPreview(title: string, entry: string, files: Record<string, string>): string {
  const entryContent = files[entry] ?? '<!-- Entry file not found -->'
  const isHtml = entry.endsWith('.html') || entry.endsWith('.htm')

  if (isHtml) {
    // 内联 HTML：直接嵌入，替换相对路径引用
    return [
      '<!DOCTYPE html><html><head><meta charset="utf-8">',
      `<title>${title} — Preview</title>`,
      '<base href=".">',
      '</head><body>',
      '<!-- Inline preview of ' + entry + ' -->',
      entryContent,
      '</body></html>',
    ].join('\n')
  }

  // 非 HTML 文件：用 pre 包装
  return [
    '<!DOCTYPE html><html><head><meta charset="utf-8">',
    `<title>${title} — Preview</title>`,
    '<style>body{font-family:monospace;padding:1em;white-space:pre-wrap;background:#f5f5f5}</style>',
    '</head><body>',
    `<h2>${title}</h2>`,
    `<p>Entry: ${entry}</p>`,
    '<hr>',
    `<pre>${escapeHtml(entryContent)}</pre>`,
    '</body></html>',
  ].join('\n')
}
