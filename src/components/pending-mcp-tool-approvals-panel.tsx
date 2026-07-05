'use client'

import { Check, Loader2, PlugZap, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { AgentAvatar } from '@/components/agent-avatar'
import { Button } from '@/components/ui/button'
import {
  approvePendingMcpToolApproval,
  fetchPendingMcpToolApprovals,
  rejectPendingMcpToolApproval,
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
    <div className="shrink-0 space-y-2 border-t bg-sky-50/50 px-4 py-2.5 dark:bg-sky-950/10">
      {pending.map((approval) => (
        <PendingMcpToolApprovalCard
          key={approval.id}
          conversationId={conversationId}
          pending={approval}
        />
      ))}
    </div>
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
  const argsPreview = useMemo(() => formatArgsPreview(pending.args), [pending.args])

  const handleApprove = useCallback(async () => {
    setBusy('approve')
    setError(null)
    try {
      await approvePendingMcpToolApproval(conversationId, pending.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setBusy(null)
    }
  }, [conversationId, pending.id])

  const handleReject = useCallback(async () => {
    setBusy('reject')
    setError(null)
    try {
      await rejectPendingMcpToolApproval(conversationId, pending.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setBusy(null)
    }
  }, [conversationId, pending.id])

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-lg border border-sky-200 bg-card px-3 py-2 text-xs shadow-sm',
        'dark:border-sky-900/50',
      )}
    >
      <div className="flex shrink-0 items-center gap-2">
        {agent ? <AgentAvatar agent={agent} size="sm" /> : <div className="size-6 rounded-md bg-muted" />}
        <PlugZap className="size-4 text-sky-600" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="shrink-0 font-medium">{agent?.name ?? 'Agent'}</span>
          <span className="shrink-0 text-muted-foreground">请求调用外部 MCP</span>
          <code className="truncate font-mono text-[11px]">{pending.exportedToolName}</code>
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-[10px] text-muted-foreground">
          <span className="shrink-0">{pending.serverName}</span>
          <span>·</span>
          <span className="truncate font-mono">{argsPreview}</span>
          {error && <span className="text-destructive">· {error}</span>}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          size="sm"
          variant="ghost"
          onClick={handleReject}
          disabled={!!busy}
          className="h-7 px-2.5 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/30"
          title="拒绝"
        >
          {busy === 'reject' ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}
          拒绝
        </Button>
        <Button
          size="sm"
          onClick={handleApprove}
          disabled={!!busy}
          className="h-7 bg-[#3370FF] px-2.5 text-white hover:bg-[#2860e5]"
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
