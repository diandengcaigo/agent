'use client'

import { Check, Loader2, PlugZap, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { AgentAvatar } from '@/components/agent-avatar'
import { Button } from '@/components/ui/button'
import {
  approvePendingMcpToolApproval,
  fetchPendingMcpToolApprovals,
  isStalePendingActionError,
  rejectPendingMcpToolApproval,
  stalePendingActionMessage,
} from '@/lib/api'
import { cn } from '@/lib/utils'
import { useAppStore, usePendingMcpToolApprovals } from '@/stores/app-store'
import type { PendingMcpToolApproval } from '@/shared/types'

export function PendingMcpToolApprovalsPanel({ conversationId }: { conversationId: string }) {
  const pending = usePendingMcpToolApprovals(conversationId)
  const setPendingMcpToolApprovalsForConversation = useAppStore(
    (s) => s.setPendingMcpToolApprovalsForConversation,
  )

  useEffect(() => {
    let cancelled = false
    fetchPendingMcpToolApprovals(conversationId)
      .then((list) => {
        if (!cancelled) setPendingMcpToolApprovalsForConversation(conversationId, list)
      })
      .catch((err) => {
        console.warn('[PendingMcpToolApprovalsPanel] fetch failed', err)
      })
    return () => {
      cancelled = true
    }
  }, [conversationId, setPendingMcpToolApprovalsForConversation])

  if (pending.length === 0) return null

  return (
    <section className="surface-panel-soft shrink-0 space-y-2 rounded-[26px] border border-border/70 px-3 py-3 shadow-sm">
      <div className="flex items-center justify-between gap-3 px-1">
        <div>
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">MCP approvals</div>
          <div className="mt-1 text-sm font-medium">等待授权的外部工具调用</div>
        </div>
        <div className="rounded-full border border-sky-500/20 bg-sky-500/10 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-sky-700 dark:text-sky-300">
          {pending.length} 条
        </div>
      </div>
      {pending.map((approval) => (
        <PendingMcpToolApprovalCard
          key={approval.id}
          conversationId={conversationId}
          pending={approval}
        />
      ))}
    </section>
  )
}

function PendingMcpToolApprovalCard({
  conversationId,
  pending,
}: {
  conversationId: string
  pending: PendingMcpToolApproval
}) {
  const agent = useAppStore((s) => s.agents[pending.agentId])
  const [busy, setBusy] = useState<null | 'approve' | 'reject'>(null)
  const [error, setError] = useState<string | null>(null)
  const [stale, setStale] = useState(false)
  const argsPreview = useMemo(() => formatArgsPreview(pending.args), [pending.args])

  const handleApprove = useCallback(async () => {
    setBusy('approve')
    setError(null)
    try {
      await approvePendingMcpToolApproval(conversationId, pending.id)
    } catch (err) {
      if (isStalePendingActionError(err)) {
        setStale(true)
        setError(stalePendingActionMessage('这个 MCP 授权'))
      } else {
        setError(err instanceof Error ? err.message : String(err))
      }
      setBusy(null)
    }
  }, [conversationId, pending.id])

  const handleReject = useCallback(async () => {
    setBusy('reject')
    setError(null)
    try {
      await rejectPendingMcpToolApproval(conversationId, pending.id)
    } catch (err) {
      if (isStalePendingActionError(err)) {
        setStale(true)
        setError(stalePendingActionMessage('这个 MCP 授权'))
      } else {
        setError(err instanceof Error ? err.message : String(err))
      }
      setBusy(null)
    }
  }, [conversationId, pending.id])

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-[20px] border border-border/70 bg-background/90 px-3 py-3 text-xs shadow-sm backdrop-blur-sm transition',
        'hover:border-border/90 hover:bg-background',
      )}
    >
      <div className="flex shrink-0 items-center gap-2">
        {agent ? <AgentAvatar agent={agent} size="sm" /> : <div className="size-6 rounded-md bg-muted" />}
        <PlugZap className="size-4 text-sky-600" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="shrink-0 font-medium">{agent?.name ?? 'Agent'}</span>
          <span className="inline-flex shrink-0 items-center rounded-full border border-border/70 bg-muted/60 px-1.5 py-0.5 text-[10px] text-muted-foreground">
            mcp
          </span>
          <code className="min-w-0 truncate font-mono text-[11px] text-foreground/90">{pending.exportedToolName}</code>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
          <span className="shrink-0">{pending.serverName}</span>
          <span className="truncate font-mono">{argsPreview}</span>
          {error && <span className={stale ? 'text-amber-700 dark:text-amber-300' : 'text-destructive'}>· {error}</span>}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          size="sm"
          variant="ghost"
          onClick={handleReject}
          disabled={!!busy || stale}
          className="h-7 rounded-full px-2.5 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30"
          title="拒绝"
        >
          {busy === 'reject' ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}
          拒绝
        </Button>
        <Button
          size="sm"
          onClick={handleApprove}
          disabled={!!busy || stale}
          className="h-7 rounded-full bg-[#3370FF] px-2.5 text-white hover:bg-[#2860e5]"
          title="批准"
        >
          {busy === 'approve' ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
          批准
        </Button>
      </div>
    </div>
  )
}

function formatArgsPreview(args: unknown): string {
  try {
    const text = JSON.stringify(args)
    return text.length > 160 ? `${text.slice(0, 157)}...` : text
  } catch {
    return '[unserializable args]'
  }
}
