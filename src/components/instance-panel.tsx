'use client'

import {
  Archive,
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

  function handleFileSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    // TODO: Upload to /api/instances/import/preview, show conflict UI, then confirm
    setNotice(`已选择文件: ${file.name}（导入功能即将上线）`)
    // Reset so the same file can be selected again
    if (fileRef.current) fileRef.current.value = ''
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

          {/* Import — file picker + placeholder */}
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
            选择 .agenthub-instance.gz 文件，预览冲突后确认导入
          </span>
        </CardContent>
      </Card>

      {/* Import placeholder: future preview + confirm UI */}
      <Card size="sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Archive className="size-4" />
            导入预览
          </CardTitle>
          <CardDescription>
            TODO: 上传 .gz 后将调用 /api/instances/import/preview 显示冲突列表，确认后调用 /api/instances/import/confirm 执行导入
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            导入功能的冲突预览和确认 UI 即将在此处实现。<br />
            API 路由已就绪（POST /api/instances/import/preview + POST /api/instances/import/confirm）。
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
