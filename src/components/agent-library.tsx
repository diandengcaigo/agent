'use client'

import { ClipboardCheck, Download, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import Link from 'next/link'
import { useRef, useState } from 'react'

import { AgentInfoPopover } from '@/components/agent-info-popover'
import { CreateAgentDialog } from '@/components/create-agent-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { AgentRow } from '@/db/schema'
import { deleteAgent as deleteAgentAPI, exportAgentConfig, importAgentConfig } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useAgentList, useAppStore } from '@/stores/app-store'

/**
 * AgentLibrary — 「Agents」tab 的内容。列出内置 + 自建 Agent，
 * 顶部入口创建新的，自建项 hover 显示编辑 / 删除。
 */
export function AgentLibrary() {
  const agents = useAgentList()
  const upsertAgent = useAppStore((s) => s.upsertAgent)
  const removeAgent = useAppStore((s) => s.removeAgent)

  const [formOpen, setFormOpen] = useState(false)
  const [editingAgent, setEditingAgent] = useState<AgentRow | null>(null)
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const importFileRef = useRef<HTMLInputElement | null>(null)

  const deleteTarget = deleteTargetId ? agents.find((a) => a.id === deleteTargetId) : null

  const openCreate = () => {
    setEditingAgent(null)
    setFormOpen(true)
  }
  const openEdit = (agent: AgentRow) => {
    setEditingAgent(agent)
    setFormOpen(true)
  }
  const handleFormOpenChange = (open: boolean) => {
    setFormOpen(open)
    if (!open) setEditingAgent(null)
  }

  const confirmDelete = async () => {
    if (!deleteTargetId) return
    setDeleting(true)
    try {
      await deleteAgentAPI(deleteTargetId)
      removeAgent(deleteTargetId)
      setDeleteTargetId(null)
    } catch (err) {
      console.error('[AgentLibrary] delete failed', err)
    } finally {
      setDeleting(false)
    }
  }

  const handleExport = async (agent: AgentRow) => {
    try {
      const payload = await exportAgentConfig(agent.id)
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8',
      })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${agent.name || 'agent'}.agent.json`
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('[AgentLibrary] export failed', err)
    }
  }

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const text = await file.text()
      const payload = JSON.parse(text) as Parameters<typeof importAgentConfig>[0]
      const agent = await importAgentConfig(payload)
      upsertAgent(agent)
    } catch (err) {
      console.error('[AgentLibrary] import failed', err)
    } finally {
      if (importFileRef.current) importFileRef.current.value = ''
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-3 pt-3">
        <div className="flex gap-2">
          <Button className="flex-1 justify-start gap-2" variant="outline" onClick={openCreate}>
            <Plus className="size-4" />
            创建 Agent
          </Button>
          <Link
            href="/agents/new"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm font-medium shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            女娲向导
          </Link>
          <Link
            href="/agents/reviews"
            title="Agent draft reviews"
            className="inline-flex size-9 items-center justify-center rounded-md border border-input bg-background shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <ClipboardCheck className="size-4" />
          </Link>
          <Button
            className="gap-2"
            variant="outline"
            onClick={() => importFileRef.current?.click()}
          >
            <Upload className="size-4" />
            导入
          </Button>
          <input
            ref={importFileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              void handleImportFile(file)
            }}
          />
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-1 p-2">
          {agents.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-muted-foreground">
              没有 Agent
            </div>
          ) : (
            agents.map((a) => (
              <div
                key={a.id}
                className="group flex items-start gap-2 rounded-md border bg-card px-2 py-2 transition hover:border-foreground/20"
              >
                <AgentInfoPopover agent={a} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-medium">{a.name}</span>
                    {a.isBuiltin && (
                      <span className="shrink-0 rounded bg-muted px-1 py-0.5 font-mono text-[9px] text-muted-foreground">
                        内置
                      </span>
                    )}
                    {a.isOrchestrator && (
                      <span className="shrink-0 rounded bg-primary/10 px-1 py-0.5 font-mono text-[9px] text-primary">
                        Orchestrator
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 line-clamp-2 text-[10px] text-muted-foreground">
                    {a.description}
                  </div>
                  <div className="mt-0.5 font-mono text-[9px] text-muted-foreground">
                    {a.adapterName}
                    {a.modelId ? ` · ${a.modelId}` : ''}
                  </div>
                </div>
                <div className="flex shrink-0 self-center gap-1 opacity-0 transition group-hover:opacity-100">
                  {!a.isBuiltin && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        void handleExport(a)
                      }}
                      title="导出 Agent"
                      className="text-muted-foreground transition hover:text-foreground"
                    >
                      <Download className="size-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      openEdit(a)
                    }}
                    title="编辑 Agent"
                    className="text-muted-foreground transition hover:text-foreground"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  {!a.isBuiltin && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setDeleteTargetId(a.id)
                      }}
                      title="删除 Agent"
                      className={cn('text-muted-foreground transition hover:text-red-600')}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      <CreateAgentDialog
        open={formOpen}
        onOpenChange={handleFormOpenChange}
        agent={editingAgent ?? undefined}
      />

      <Dialog open={!!deleteTargetId} onOpenChange={(open) => !open && setDeleteTargetId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>删除 Agent</DialogTitle>
            <DialogDescription>
              确定删除「{deleteTarget?.name}」吗？已使用该 Agent 的会话将无法继续使用它。该操作不可恢复。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTargetId(null)}>
              取消
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700"
              onClick={() => void confirmDelete()}
              disabled={deleting}
            >
              {deleting ? '删除中...' : '删除'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
