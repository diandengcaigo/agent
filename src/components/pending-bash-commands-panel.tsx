'use client'

import { Check, Loader2, Terminal, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { AgentAvatar } from '@/components/agent-avatar'
import { Button } from '@/components/ui/button'
import {
  approvePendingBashCommand,
  fetchPendingBashCommands,
  isStalePendingActionError,
  rejectPendingBashCommand,
  stalePendingActionMessage,
} from '@/lib/api'
import { cn } from '@/lib/utils'
import { useAppStore, usePendingBashCommands } from '@/stores/app-store'
import type { PendingBashCommand } from '@/shared/types'

export function PendingBashCommandsPanel({ conversationId }: { conversationId: string }) {
  const pending = usePendingBashCommands(conversationId)
  const setPendingBashCommandsForConversation = useAppStore(
    (s) => s.setPendingBashCommandsForConversation,
  )

  useEffect(() => {
    let cancelled = false
    fetchPendingBashCommands(conversationId)
      .then((list) => {
        if (!cancelled) setPendingBashCommandsForConversation(conversationId, list)
      })
      .catch((err) => {
        console.warn('[PendingBashCommandsPanel] fetch failed', err)
      })
    return () => {
      cancelled = true
    }
  }, [conversationId, setPendingBashCommandsForConversation])

  if (pending.length === 0) return null

  return (
    <section className="surface-panel-soft shrink-0 space-y-2 rounded-[26px] border border-border/70 px-3 py-3 shadow-sm">
      <div className="flex items-center justify-between gap-3 px-1">
        <div>
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Shell approvals</div>
          <div className="mt-1 text-sm font-medium">等待执行的命令</div>
        </div>
        <div className="rounded-full border border-orange-500/20 bg-orange-500/10 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-orange-700 dark:text-orange-300">
          {pending.length} 条
        </div>
      </div>
      {pending.map((command) => (
        <PendingBashCommandCard
          key={command.id}
          conversationId={conversationId}
          pending={command}
        />
      ))}
    </section>
  )
}

function PendingBashCommandCard({
  conversationId,
  pending,
}: {
  conversationId: string
  pending: PendingBashCommand
}) {
  const agent = useAppStore((s) => s.agents[pending.agentId])
  const [busy, setBusy] = useState<null | 'approve' | 'reject'>(null)
  const [error, setError] = useState<string | null>(null)
  const [stale, setStale] = useState(false)

  const handleApprove = useCallback(async () => {
    setBusy('approve')
    setError(null)
    try {
      await approvePendingBashCommand(conversationId, pending.id)
    } catch (err) {
      if (isStalePendingActionError(err)) {
        setStale(true)
        setError(stalePendingActionMessage('这条命令'))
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
      await rejectPendingBashCommand(conversationId, pending.id)
    } catch (err) {
      if (isStalePendingActionError(err)) {
        setStale(true)
        setError(stalePendingActionMessage('这条命令'))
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
        'dark:border-orange-900/40',
      )}
    >
      <div className="flex shrink-0 items-center gap-2">
        {agent ? <AgentAvatar agent={agent} size="sm" /> : <div className="size-6 rounded-md bg-muted" />}
        <Terminal className="size-4 text-orange-600" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="shrink-0 font-medium">{agent?.name ?? 'Agent'}</span>
          <span className="inline-flex shrink-0 items-center rounded-full border border-border/70 bg-muted/60 px-1.5 py-0.5 text-[10px] text-muted-foreground">
            terminal
          </span>
          <code className="min-w-0 truncate font-mono text-[11px] text-foreground/90">{pending.command}</code>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
          <span className="truncate">原因：{pending.reason}</span>
          <span className="truncate font-mono">{pending.cwd}</span>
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
          title="执行"
        >
          {busy === 'approve' ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
          执行
        </Button>
      </div>
    </div>
  )
}
