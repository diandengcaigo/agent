'use client'

import {
  Archive,
  CheckCircle2,
  Database,
  Download,
  FolderOpen,
  HardDrive,
  Loader2,
  MessageCircle,
  Upload,
  Users,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

interface InstanceInfo {
  dataDir: string
  dbSize: number
}

interface AgentListResponse {
  agents: unknown[]
  error?: string
}

interface ConversationListResponse {
  conversations: unknown[]
  error?: string
}

type ImportEntityType = 'agent' | 'skill' | 'memory' | 'cron' | 'webhook' | 'conversation'
type ImportStrategy = 'skip' | 'overwrite' | 'rename'

interface PreviewItem {
  id: string
  name: string
  status: 'new' | 'conflict'
  existingName?: string
  conflictReason?: 'id' | 'content' | 'path'
}

interface ImportPreview {
  agents: PreviewItem[]
  skills: PreviewItem[]
  memories: PreviewItem[]
  cronJobs: PreviewItem[]
  webhooks: PreviewItem[]
  conversations: PreviewItem[]
  conflictCount: number
  newCount: number
}

interface ImportResult {
  imported: Record<string, number>
  skipped: number
  errors: Array<{ itemType: string; itemId: string; message: string }>
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  const value = bytes / Math.pow(1024, i)
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

export default function InstancePanel() {
  const [info, setInfo] = useState<InstanceInfo | null>(null)
  const [agentCount, setAgentCount] = useState<number | null>(null)
  const [conversationCount, setConversationCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [importToken, setImportToken] = useState<string | null>(null)
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null)
  const [importStrategies, setImportStrategies] = useState<Record<string, ImportStrategy>>({})
  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setError(null)
      try {
        const [infoRes, agentsRes, convsRes] = await Promise.all([
          fetch('/api/instances'),
          fetch('/api/agents'),
          fetch('/api/conversations'),
        ])

        const infoData = (await infoRes.json().catch(() => ({}))) as InstanceInfo & { error?: string }
        const agentsData = (await agentsRes.json().catch(() => ({}))) as AgentListResponse
        const convsData = (await convsRes.json().catch(() => ({}))) as ConversationListResponse

        if (cancelled) return

        if (infoData.error) throw new Error(infoData.error)
        if (agentsData.error) throw new Error(agentsData.error)
        if (convsData.error) throw new Error(convsData.error)

        setInfo(infoData)
        setAgentCount(agentsData.agents?.length ?? 0)
        setConversationCount(convsData.conversations?.length ?? 0)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [])

  async function handleExport() {
    setBusy('export')
    setError(null)
    setNotice(null)
    try {
      const response = await fetch('/api/instances/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(payload.error ?? response.statusText)
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `agenthub-instance-${new Date().toISOString().slice(0, 10)}.agenthub-instance.gz`
      document.body.appendChild(anchor)
      anchor.click()
      document.body.removeChild(anchor)
      URL.revokeObjectURL(url)
      setNotice('实例导出成功')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  function handleImportClick() {
    fileRef.current?.click()
  }

  async function handleFileSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setBusy('import-preview')
    setError(null)
    setNotice(null)
    setImportToken(null)
    setImportPreview(null)
    setImportResult(null)
    try {
      const formData = new FormData()
      formData.set('file', file)
      const response = await fetch('/api/instances/import/preview', {
        method: 'POST',
        body: formData,
      })
      const payload = (await response.json().catch(() => ({}))) as {
        token?: string
        preview?: ImportPreview
        error?: string
      }
      if (!response.ok || !payload.token || !payload.preview) {
        throw new Error(payload.error ?? response.statusText)
      }

      setImportToken(payload.token)
      setImportPreview(payload.preview)
      setImportStrategies(buildDefaultStrategies(payload.preview))
      setNotice(`已载入导入预览: ${file.name}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function handleConfirmImport() {
    if (!importToken || !importPreview) return
    setBusy('import-confirm')
    setError(null)
    setNotice(null)
    try {
      const resolutions = flattenPreview(importPreview).map((item) => ({
        id: item.id,
        type: item.type,
        strategy: importStrategies[item.id] ?? (item.status === 'conflict' ? 'skip' : 'overwrite'),
      }))
      const response = await fetch('/api/instances/import/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: importToken, resolutions }),
      })
      const payload = (await response.json().catch(() => ({}))) as ImportResult & { error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)

      setImportResult(payload)
      setImportToken(null)
      setImportPreview(null)
      setNotice('实例导入完成')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-4">
      {/* Instance info cards */}
      {loading ? (
        <div className="flex h-40 items-center justify-center rounded-lg border">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {error && (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm text-foreground">
              {notice}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card size="sm">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <FolderOpen className="size-3.5" />
                  数据目录
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="truncate text-xs font-mono text-muted-foreground" title={info?.dataDir ?? ''}>
                  {info?.dataDir ?? '—'}
                </p>
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <Database className="size-3.5" />
                  DB 大小
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-semibold tabular-nums">
                  {info ? formatBytes(info.dbSize) : '—'}
                </p>
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <Users className="size-3.5" />
                  Agent 数量
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg font-semibold tabular-nums">
                    {agentCount ?? '—'}
                  </span>
                  <Badge variant="outline">自定义</Badge>
                </div>
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <MessageCircle className="size-3.5" />
                  对话数量
                </CardDescription>
              </CardHeader>
              <CardContent>
                <span className="text-lg font-semibold tabular-nums">
                  {conversationCount ?? '—'}
                </span>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* Actions */}
      <Card size="sm">
        <CardHeader className="border-b pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <HardDrive className="size-4" />
            实例操作
          </CardTitle>
          <CardDescription>
            导出当前实例数据或从备份文件导入
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3 pt-4">
          {/* Export */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleExport()}
            disabled={busy === 'export'}
          >
            {busy === 'export' ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Download className="size-3.5" />
            )}
            导出实例 (.gz)
          </Button>

          {/* Import */}
          <input
            ref={fileRef}
            type="file"
            accept=".gz,.agenthub-instance.gz"
            className="hidden"
            onChange={handleFileSelected}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={handleImportClick}
            disabled={busy === 'import'}
          >
            {busy === 'import' ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Upload className="size-3.5" />
            )}
            导入实例
          </Button>

          <span className="text-xs text-muted-foreground">
            .agenthub-instance.gz
          </span>
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Archive className="size-4" />
            导入预览
          </CardTitle>
          <CardDescription>
            {importPreview
              ? `${importPreview.newCount} 个新增，${importPreview.conflictCount} 个冲突`
              : importResult
                ? `已导入 ${Object.values(importResult.imported).reduce((sum, value) => sum + value, 0)} 项，跳过 ${importResult.skipped} 项`
                : '选择归档文件后显示导入内容'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {importPreview ? (
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {previewGroups(importPreview).map((group) => (
                  <div key={group.type} className="rounded-md border px-3 py-2">
                    <div className="text-xs text-muted-foreground">{group.label}</div>
                    <div className="mt-1 text-lg font-semibold tabular-nums">{group.items.length}</div>
                  </div>
                ))}
              </div>

              <div className="max-h-72 overflow-auto rounded-md border">
                {flattenPreview(importPreview).map((item) => (
                  <div
                    key={`${item.type}:${item.id}`}
                    className="flex items-center justify-between gap-3 border-b px-3 py-2 last:border-b-0"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant={item.status === 'conflict' ? 'destructive' : 'outline'}>
                          {item.status === 'conflict' ? '冲突' : '新增'}
                        </Badge>
                        <span className="truncate text-sm font-medium">{item.name || item.id}</span>
                      </div>
                      <div className="mt-0.5 truncate text-xs text-muted-foreground">
                        {entityLabel(item.type)} · {item.id}
                        {item.conflictReason ? ` · ${conflictReasonLabel(item.conflictReason)}` : ''}
                      </div>
                    </div>
                    <select
                      className="h-7 rounded-md border bg-background px-2 text-xs"
                      value={importStrategies[item.id] ?? (item.status === 'conflict' ? 'skip' : 'overwrite')}
                      onChange={(event) => {
                        setImportStrategies((current) => ({
                          ...current,
                          [item.id]: event.target.value as ImportStrategy,
                        }))
                      }}
                    >
                      <option value="overwrite">导入</option>
                      <option value="rename">重命名导入</option>
                      <option value="skip">跳过</option>
                    </select>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setImportToken(null)
                    setImportPreview(null)
                    setImportStrategies({})
                  }}
                >
                  取消
                </Button>
                <Button
                  size="sm"
                  disabled={busy === 'import-confirm'}
                  onClick={() => void handleConfirmImport()}
                >
                  {busy === 'import-confirm' ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="size-3.5" />
                  )}
                  确认导入
                </Button>
              </div>
            </div>
          ) : importResult ? (
            <div className="rounded-md border px-4 py-3 text-sm">
              <div className="font-medium">导入结果</div>
              <div className="mt-1 text-muted-foreground">
                导入 {Object.values(importResult.imported).reduce((sum, value) => sum + value, 0)} 项，
                跳过 {importResult.skipped} 项，
                错误 {importResult.errors.length} 项
              </div>
            </div>
          ) : (
            <div className="rounded-md border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              尚未选择导入文件
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function previewGroups(preview: ImportPreview): Array<{
  type: ImportEntityType
  label: string
  items: PreviewItem[]
}> {
  return [
    { type: 'agent', label: 'Agents', items: preview.agents ?? [] },
    { type: 'skill', label: 'Skills', items: preview.skills ?? [] },
    { type: 'memory', label: 'Memory', items: preview.memories ?? [] },
    { type: 'cron', label: 'Cron', items: preview.cronJobs ?? [] },
    { type: 'webhook', label: 'Webhook', items: preview.webhooks ?? [] },
    { type: 'conversation', label: 'Conversations', items: preview.conversations ?? [] },
  ]
}

function flattenPreview(preview: ImportPreview): Array<PreviewItem & { type: ImportEntityType }> {
  return previewGroups(preview).flatMap((group) =>
    group.items.map((item) => ({ ...item, type: group.type })),
  )
}

function buildDefaultStrategies(preview: ImportPreview): Record<string, ImportStrategy> {
  return Object.fromEntries(
    flattenPreview(preview).map((item) => [
      item.id,
      item.status === 'conflict' ? 'skip' : 'overwrite',
    ]),
  )
}

function entityLabel(type: ImportEntityType): string {
  const labels: Record<ImportEntityType, string> = {
    agent: 'Agent',
    skill: 'Skill',
    memory: 'Memory',
    cron: 'Cron',
    webhook: 'Webhook',
    conversation: 'Conversation',
  }
  return labels[type]
}

function conflictReasonLabel(reason: NonNullable<PreviewItem['conflictReason']>): string {
  const labels: Record<NonNullable<PreviewItem['conflictReason']>, string> = {
    id: 'ID 冲突',
    content: '内容重复',
    path: 'Path 冲突',
  }
  return labels[reason]
}
